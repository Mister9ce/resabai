import * as SQLite from 'expo-sqlite';
import { create } from 'zustand';

export type MessageRole = 'user' | 'ai' | 'system';

export interface Message {
    id: number;
    conversationId: number;
    role: MessageRole;
    text: string;
    imageUri?: string;
    timestamp: string;
    isStreaming?: boolean;
}

export interface Conversation {
    id: number;
    name: string;
    createdAt: string;
    updatedAt: string;
    lastMessage?: string;
}

interface ConversationState {
    conversations: Conversation[];
    activeConversationId: number | null;
    messages: Message[];
    streamingText: string;
    isStreaming: boolean;

    initDB: () => Promise<void>;
    loadConversations: () => Promise<void>;
    createConversation: (name?: string) => Promise<number>;
    selectConversation: (id: number) => Promise<void>;
    renameConversation: (id: number, name: string) => Promise<void>;
    deleteConversation: (id: number) => Promise<void>;
    addMessage: (msg: Omit<Message, 'id' | 'timestamp'>) => Promise<number>;
    updateLastMessage: (id: number, text: string) => Promise<void>;
    clearMessages: () => void;
    setStreamingText: (text: string) => void;
    appendStreamingToken: (token: string) => void;
    commitStreamingMessage: () => Promise<void>;
    exportConversation: () => string;
}

// Singleton synchronous database opened once
let db: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<void> | null = null;

function getDb(): SQLite.SQLiteDatabase | null {
    if (!db) {
        try {
            db = SQLite.openDatabaseSync('resabai_conversations.db');
        } catch (e) {
            console.warn('[ConversationDB] Failed to open:', e);
        }
    }
    return db;
}

function safeRun(fn: () => void): void {
    try { fn(); } catch (e) { console.warn('[ConversationDB] operation failed:', e); }
}

export const useConversationStore = create<ConversationState>((set, get) => ({
    conversations: [],
    activeConversationId: null,
    messages: [],
    streamingText: '',
    isStreaming: false,

    initDB: async () => {
        // Prevent concurrent inits
        if (initPromise) return initPromise;
        initPromise = (async () => {
            const database = getDb();
            if (!database) return;

            safeRun(() => database.execSync(`PRAGMA journal_mode = WAL;`));
            safeRun(() => database.execSync(`PRAGMA foreign_keys = ON;`));

            safeRun(() => database.execSync(`
                CREATE TABLE IF NOT EXISTS conversations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL DEFAULT 'New Chat',
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                    last_message TEXT DEFAULT ''
                );
            `));

            safeRun(() => database.execSync(`
                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    conversation_id INTEGER NOT NULL,
                    role TEXT NOT NULL,
                    text TEXT NOT NULL DEFAULT '',
                    image_uri TEXT,
                    timestamp TEXT NOT NULL DEFAULT (datetime('now')),
                    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
                );
            `));

            safeRun(() => database.execSync(`
                CREATE TABLE IF NOT EXISTS user_memories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    fact TEXT NOT NULL,
                    category TEXT DEFAULT 'general',
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    accessed_at TEXT NOT NULL DEFAULT (datetime('now')),
                    access_count INTEGER DEFAULT 1
                );
            `));

            await get().loadConversations();

            const convs = get().conversations;
            if (convs.length === 0) {
                const id = await get().createConversation('New Chat');
                set({ activeConversationId: id });
            } else {
                await get().selectConversation(convs[0].id);
            }
        })();
        try { await initPromise; } catch (e) { console.warn('[ConversationDB] init error:', e); }
    },

    loadConversations: async () => {
        const database = getDb();
        if (!database) return;
        try {
            const rows = database.getAllSync<any>(
                `SELECT * FROM conversations ORDER BY updated_at DESC`
            );
            set({
                conversations: rows.map((r) => ({
                    id: r.id,
                    name: r.name,
                    createdAt: r.created_at,
                    updatedAt: r.updated_at,
                    lastMessage: r.last_message ?? '',
                }))
            });
        } catch (e) { console.warn('[ConversationDB] loadConversations failed:', e); }
    },

    createConversation: async (name = 'New Chat') => {
        const database = getDb();
        if (!database) return -1;
        try {
            const result = database.runSync(
                `INSERT INTO conversations (name) VALUES (?)`, [name]
            );
            await get().loadConversations();
            return result.lastInsertRowId;
        } catch (e) {
            console.warn('[ConversationDB] createConversation failed:', e);
            return -1;
        }
    },

    selectConversation: async (id: number) => {
        const database = getDb();
        set({ activeConversationId: id, messages: [] });
        if (!database) return;
        try {
            const rows = database.getAllSync<any>(
                `SELECT * FROM messages WHERE conversation_id = ? ORDER BY id ASC`, [id]
            );
            set({
                messages: rows.map((r) => ({
                    id: r.id,
                    conversationId: r.conversation_id,
                    role: r.role as MessageRole,
                    text: r.text,
                    imageUri: r.image_uri ?? undefined,
                    timestamp: r.timestamp,
                }))
            });
        } catch (e) { console.warn('[ConversationDB] selectConversation failed:', e); }
    },

    renameConversation: async (id, name) => {
        const database = getDb();
        if (!database) return;
        try {
            database.runSync(
                `UPDATE conversations SET name = ?, updated_at = datetime('now') WHERE id = ?`,
                [name, id]
            );
            await get().loadConversations();
        } catch (e) { console.warn('[ConversationDB] renameConversation failed:', e); }
    },

    deleteConversation: async (id) => {
        const database = getDb();
        if (!database) return;
        try {
            database.runSync(`DELETE FROM conversations WHERE id = ?`, [id]);
        } catch (e) { console.warn('[ConversationDB] deleteConversation failed:', e); }
        set((s) => ({ conversations: s.conversations.filter(c => c.id !== id) }));
        if (get().activeConversationId === id) {
            const remaining = get().conversations;
            if (remaining.length > 0) {
                await get().selectConversation(remaining[0].id);
            } else {
                const newId = await get().createConversation('New Chat');
                set({ activeConversationId: newId });
            }
        }
    },

    addMessage: async (msg) => {
        const database = getDb();
        const convId = msg.conversationId ?? get().activeConversationId;
        if (!database || !convId || convId === -1) return -1;

        try {
            const result = database.runSync(
                `INSERT INTO messages (conversation_id, role, text, image_uri) VALUES (?, ?, ?, ?)`,
                [convId, msg.role, msg.text, msg.imageUri ?? null]
            );

            const newMsg: Message = {
                id: result.lastInsertRowId,
                conversationId: convId,
                role: msg.role,
                text: msg.text,
                imageUri: msg.imageUri,
                timestamp: new Date().toISOString(),
            };
            set((s) => ({ messages: [...s.messages, newMsg] }));

            // Update conversation preview
            safeRun(() => database.runSync(
                `UPDATE conversations SET last_message = ?, updated_at = datetime('now') WHERE id = ?`,
                [msg.text.slice(0, 80), convId]
            ));
            await get().loadConversations();

            return result.lastInsertRowId;
        } catch (e) {
            console.warn('[ConversationDB] addMessage failed:', e);
            return -1;
        }
    },

    updateLastMessage: async (id, text) => {
        const database = getDb();
        if (!database) return;
        try {
            database.runSync(`UPDATE messages SET text = ? WHERE id = ?`, [text, id]);
            set((s) => ({
                messages: s.messages.map(m => m.id === id ? { ...m, text } : m)
            }));
        } catch (e) { console.warn('[ConversationDB] updateLastMessage failed:', e); }
    },

    clearMessages: () => set({ messages: [], streamingText: '' }),

    setStreamingText: (text) => set({ streamingText: text }),

    appendStreamingToken: (token) =>
        set((s) => ({ streamingText: s.streamingText + token })),

    commitStreamingMessage: async () => {
        const text = get().streamingText;
        if (!text.trim()) return;
        set({ streamingText: '', isStreaming: false });
        await get().addMessage({
            conversationId: get().activeConversationId!,
            role: 'ai',
            text,
        });
    },

    exportConversation: () => {
        const msgs = get().messages;
        const lines = msgs.map(m => {
            const who = m.role === 'ai' ? 'Medical Assistant' : 'You';
            const time = new Date(m.timestamp).toLocaleTimeString();
            return `[${time}] ${who}: ${m.text}`;
        });
        return `ResabAI Chat Export\n${'='.repeat(40)}\nExported: ${new Date().toLocaleString()}\n\n${lines.join('\n\n')}`;
    },
}));
