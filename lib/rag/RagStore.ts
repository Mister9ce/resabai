import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import { create } from 'zustand';

export interface DocumentRecord {
    id: number;
    name: string;
    type: string;
    chunkCount: number;
    enabled: boolean;
    createdAt: string;
}

export interface RagChunk {
    documentId: number;
    text: string;
    chunkIndex: number;
    score?: number;
}

interface RagState {
    documents: DocumentRecord[];
    initDB: () => Promise<void>;
    ingestText: (name: string, text: string, type?: string) => Promise<void>;
    ingestFile: (name: string, filePath: string) => Promise<void>;
    search: (query: string, topK?: number) => Promise<RagChunk[]>;
    toggleDocument: (id: number, enabled: boolean) => void;
    deleteDocument: (id: number) => void;
    loadDocuments: () => void;
}

// Singleton DB for resabai_rag.db (separate from main resabai.db to avoid conflicts)
let ragDb: SQLite.SQLiteDatabase | null = null;
let ragInitPromise: Promise<void> | null = null;

function getRagDb(): SQLite.SQLiteDatabase | null {
    if (!ragDb) {
        try { ragDb = SQLite.openDatabaseSync('resabai_rag.db'); }
        catch (e) { console.warn('[RagDB] Failed to open:', e); }
    }
    return ragDb;
}

// ── Text utilities ────────────────────────────────────────────────────────────

/**
 * Clean binary/PDF content to readable text.
 * Reads raw file bytes which for PDFs contain embedded ASCII text mixed with
 * binary. This strips control chars and non-printable bytes, preserving any
 * readable words. Works for TXT, MD, CSV, and gives partial results for PDF.
 */
function extractReadableText(rawContent: string): string {
    return rawContent
        // Remove null bytes and most control characters
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, ' ')
        // Remove PDF object syntax noise: << >> obj endobj stream endstream
        .replace(/<<[^>]*>>/g, ' ')
        .replace(/\b(obj|endobj|stream|endstream|xref|trailer|startxref)\b/g, ' ')
        // Remove PDF escape sequences like \347\234\213
        .replace(/\\[0-9]{3}/g, ' ')
        // Collapse long sequences of symbols/numbers that are binary data
        .replace(/[^a-zA-Z0-9\s.,!?;:()\-'"\/\n]{4,}/g, ' ')
        // Remove lines that are purely hex/numeric (binary artifact)
        .replace(/^[0-9a-f]{8,}$/gim, '')
        // Collapse whitespace
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/** Split text into overlapping chunks (~400 words, 50-word overlap) */
function chunkText(text: string, chunkSize = 400, overlap = 50): string[] {
    const words = text.split(/\s+/).filter(w => w.length > 1); // skip single-char junk
    const chunks: string[] = [];
    let start = 0;
    while (start < words.length) {
        const chunk = words.slice(start, start + chunkSize).join(' ');
        if (chunk.trim().length > 20) chunks.push(chunk); // skip tiny chunks
        start += chunkSize - overlap;
        if (start >= words.length) break;
    }
    return chunks;
}

/**
 * Build a permissive FTS5 query from a user query string.
 * "knee surgery" → `"knee" OR "surgery"` (matches docs with EITHER word)
 * Also adds prefix search: `"knee"* OR "surgery"*`
 */
function buildFtsQuery(query: string): string {
    const words = query
        .split(/\s+/)
        .map(w => w.replace(/['"*^(){}[\]]/g, '').trim()) // strip FTS special chars
        .filter(w => w.length > 1);
    if (words.length === 0) return query;
    // Prefix search: "knee"* matches "knees", "surgery"* matches "surgical" etc
    return words.map(w => `"${w}"*`).join(' OR ');
}

// ── Store ─────────────────────────────────────────────────────────────────────

export const useRagStore = create<RagState>((set, get) => ({
    documents: [],

    initDB: async () => {
        if (ragInitPromise) return ragInitPromise;
        ragInitPromise = (async () => {
            const database = getRagDb();
            if (!database) return;

            try { database.execSync(`PRAGMA journal_mode = WAL;`); }
            catch (e) { console.warn('[RagDB] WAL pragma failed:', e); }

            try {
                database.execSync(`
                    CREATE TABLE IF NOT EXISTS rag_documents (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        name TEXT NOT NULL,
                        type TEXT DEFAULT 'text',
                        chunk_count INTEGER DEFAULT 0,
                        enabled INTEGER DEFAULT 1,
                        created_at TEXT NOT NULL DEFAULT (datetime('now'))
                    );
                `);
            } catch (e) { console.warn('[RagDB] create documents table failed:', e); }

            // Try FTS5 first; if FTS5 extension not available, fall back to regular table
            let hasFts5 = false;
            try {
                database.execSync(`
                    CREATE VIRTUAL TABLE IF NOT EXISTS rag_chunks USING fts5(
                        document_id UNINDEXED,
                        chunk_index UNINDEXED,
                        text,
                        tokenize = 'porter ascii'
                    );
                `);
                hasFts5 = true;
            } catch (e) {
                console.warn('[RagDB] FTS5 not available, trying without porter stemmer:', e);
                try {
                    database.execSync(`
                        CREATE VIRTUAL TABLE IF NOT EXISTS rag_chunks USING fts5(
                            document_id UNINDEXED,
                            chunk_index UNINDEXED,
                            text
                        );
                    `);
                    hasFts5 = true;
                } catch (e2) {
                    console.warn('[RagDB] FTS5 unavailable, using regular table:', e2);
                    try {
                        database.execSync(`
                            CREATE TABLE IF NOT EXISTS rag_chunks (
                                document_id INTEGER,
                                chunk_index INTEGER,
                                text TEXT
                            );
                            CREATE INDEX IF NOT EXISTS idx_rag_chunks_doc ON rag_chunks(document_id);
                        `);
                    } catch (e3) { console.warn('[RagDB] create chunks table failed:', e3); }
                }
            }
            console.log('[RagDB] Initialized. FTS5:', hasFts5);

            get().loadDocuments();
        })();
        try { await ragInitPromise; } catch (e) { console.warn('[RagDB] init error:', e); }
    },

    loadDocuments: () => {
        const database = getRagDb();
        if (!database) return;
        try {
            const rows = database.getAllSync<any>(`SELECT * FROM rag_documents ORDER BY created_at DESC`);
            set({
                documents: rows.map((r) => ({
                    id: r.id, name: r.name, type: r.type,
                    chunkCount: r.chunk_count,
                    enabled: r.enabled === 1,
                    createdAt: r.created_at,
                }))
            });
        } catch (e) { console.warn('[RagDB] loadDocuments failed:', e); }
    },

    ingestText: async (name, rawText, type = 'text') => {
        const database = getRagDb();
        if (!database) return;

        // Always clean the text (handles PDF binary, plain text, etc.)
        const cleanedText = extractReadableText(rawText);
        const chunks = chunkText(cleanedText);

        console.log(`[RagDB] Ingesting "${name}": ${rawText.length} bytes → ${cleanedText.length} chars → ${chunks.length} chunks`);

        if (chunks.length === 0) {
            throw new Error(`No readable text extracted from "${name}". Try uploading a .txt file.`);
        }

        try {
            const result = database.runSync(
                `INSERT INTO rag_documents (name, type, chunk_count) VALUES (?, ?, ?)`,
                [name, type, chunks.length]
            );
            const documentId = result.lastInsertRowId;

            for (let i = 0; i < chunks.length; i++) {
                try {
                    database.runSync(
                        `INSERT INTO rag_chunks (document_id, chunk_index, text) VALUES (?, ?, ?)`,
                        [documentId, i, chunks[i]]
                    );
                } catch (e) { console.warn(`[RagDB] chunk ${i} insert failed:`, e); }
            }

            console.log(`[RagDB] Ingested ${chunks.length} chunks for doc #${documentId}`);
            get().loadDocuments();
        } catch (e) {
            console.warn('[RagDB] ingestText failed:', e);
            throw e;
        }
    },

    ingestFile: async (name, filePath) => {
        try {
            // Read as UTF-8 first — works great for .txt, .md, .csv
            // For PDFs the binary content will be cleaned by extractReadableText()
            const rawContent = await FileSystem.readAsStringAsync(filePath, {
                encoding: FileSystem.EncodingType?.UTF8 ?? 'utf8',
            });
            await get().ingestText(name, rawContent, 'file');
        } catch (e) {
            throw new Error(`Failed to read file "${name}": ${e}`);
        }
    },

    search: async (query, topK = 5) => {
        const database = getRagDb();
        if (!database) return [];

        const enabledIds = get().documents.filter(d => d.enabled).map(d => d.id);
        if (enabledIds.length === 0) {
            console.log('[RagDB] No enabled documents. Enable a document in Settings → RAG.');
            return [];
        }

        const placeholders = enabledIds.map(() => '?').join(',');
        const ftsQuery = buildFtsQuery(query);

        console.log(`[RagDB] Searching "${query}" → FTS query: "${ftsQuery}" across docs: [${enabledIds}]`);

        // Strategy 1: FTS5 with porter stemming + prefix OR search
        try {
            const rows = database.getAllSync<any>(
                `SELECT document_id, chunk_index, text, rank as score
                 FROM rag_chunks
                 WHERE rag_chunks MATCH ? AND document_id IN (${placeholders})
                 ORDER BY rank
                 LIMIT ?`,
                [ftsQuery, ...enabledIds, topK]
            );
            if (rows.length > 0) {
                console.log(`[RagDB] FTS5 found ${rows.length} results`);
                return rows.map((r) => ({
                    documentId: r.document_id, chunkIndex: r.chunk_index,
                    text: r.text, score: r.score,
                }));
            }
            console.log('[RagDB] FTS5 returned 0 results, trying LIKE fallback...');
        } catch (e) {
            console.log('[RagDB] FTS5 query failed, trying LIKE:', e);
        }

        // Strategy 2: LIKE search for each word, scored by match count
        try {
            const words = query.split(/\s+/).filter(w => w.length > 2);
            if (words.length === 0) return [];

            // Build a LIKE condition that matches ANY word
            const likeConditions = words.map(() => `text LIKE ?`).join(' OR ');
            const likeArgs = words.map(w => `%${w}%`);

            const sql = `
                SELECT document_id, chunk_index, text,
                       (${words.map(() => `CASE WHEN text LIKE ? THEN 1 ELSE 0 END`).join(' + ')}) as score
                FROM rag_chunks
                WHERE (${likeConditions}) AND document_id IN (${placeholders})
                ORDER BY score DESC
                LIMIT ?
            `;
            const rows = database.getAllSync<any>(
                sql,
                [...likeArgs, ...likeArgs, ...enabledIds, topK]
            );
            console.log(`[RagDB] LIKE search found ${rows.length} results`);
            return rows.map((r) => ({
                documentId: r.document_id, chunkIndex: r.chunk_index,
                text: r.text, score: r.score,
            }));
        } catch (e2) {
            console.warn('[RagDB] LIKE search failed:', e2);
            return [];
        }
    },

    toggleDocument: (id, enabled) => {
        const database = getRagDb();
        if (!database) return;
        try {
            database.runSync(`UPDATE rag_documents SET enabled = ? WHERE id = ?`, [enabled ? 1 : 0, id]);
            set((s) => ({ documents: s.documents.map(d => d.id === id ? { ...d, enabled } : d) }));
        } catch (e) { console.warn('[RagDB] toggleDocument failed:', e); }
    },

    deleteDocument: (id) => {
        const database = getRagDb();
        if (!database) return;
        try {
            database.runSync(`DELETE FROM rag_chunks WHERE document_id = ?`, [id]);
            database.runSync(`DELETE FROM rag_documents WHERE id = ?`, [id]);
            set((s) => ({ documents: s.documents.filter(d => d.id !== id) }));
        } catch (e) { console.warn('[RagDB] deleteDocument failed:', e); }
    },
}));
