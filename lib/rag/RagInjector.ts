import { useRagStore } from '../rag/RagStore';

// ── Context budget constants ──────────────────────────────────────────────────
// 1 token ≈ 4 chars. Use conservative estimates.
// Total n_ctx is typically 2048-4096 tokens.
// Budgets (in chars): system=800, history=1200, RAG=1200, user+response=rest
const RAG_BUDGET_CHARS = 1200;      // Max chars of RAG context to inject
const RAG_CHUNK_MAX_CHARS = 350;    // Truncate each chunk individually
const RAG_TOP_K = 3;               // Max chunks to retrieve

/**
 * Searches enabled RAG documents and formats matching chunks as context.
 * Enforces a hard character budget so the context window never overflows.
 */
export async function buildRagContext(query: string): Promise<string> {
    try {
        const chunks = await useRagStore.getState().search(query, RAG_TOP_K);
        if (chunks.length === 0) return '';

        let totalChars = 0;
        const selectedChunks: string[] = [];

        for (const chunk of chunks) {
            // Truncate each chunk to its own max
            const trimmed = chunk.text.length > RAG_CHUNK_MAX_CHARS
                ? chunk.text.slice(0, RAG_CHUNK_MAX_CHARS) + '…'
                : chunk.text;

            if (totalChars + trimmed.length > RAG_BUDGET_CHARS) {
                // Budget would be exceeded — try to fit a partial of this chunk
                const remaining = RAG_BUDGET_CHARS - totalChars;
                if (remaining > 80) {
                    selectedChunks.push(trimmed.slice(0, remaining) + '…');
                }
                break;
            }

            selectedChunks.push(trimmed);
            totalChars += trimmed.length;
        }

        if (selectedChunks.length === 0) return '';

        const body = selectedChunks
            .map((t, i) => `[Doc ${i + 1}] ${t}`)
            .join('\n\n');

        return `\n\n[KNOWLEDGE BASE]\n${body}\n[/KNOWLEDGE BASE]\n`;
    } catch (e) {
        console.warn('[RAG] Injection failed:', e);
        return '';
    }
}

/**
 * Trim conversation history to fit within a character budget.
 * Keeps the most recent messages, always includes at least the last 2.
 */
export function trimHistory(
    messages: Array<{ role: string; text: string }>,
    budgetChars = 1200,
): Array<{ role: string; text: string }> {
    if (messages.length === 0) return [];

    let total = 0;
    const result: typeof messages = [];

    // Walk from newest to oldest, add until budget
    for (let i = messages.length - 1; i >= 0; i--) {
        const msg = messages[i];
        const len = msg.text.length + 20; // +20 for "User: " / "Assistant: " prefix
        if (total + len > budgetChars && result.length >= 2) break;
        result.unshift(msg);
        total += len;
    }

    return result;
}
