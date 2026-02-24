import { getDb } from './connection';

export interface DbMessage {
    id: number;
    role: string;
    text: string;
    image_url: string | null;
    timestamp: string;
}

export function getChatMessages(): DbMessage[] {
    return getDb().getAllSync<DbMessage>('SELECT * FROM chat_messages ORDER BY id ASC');
}

export function addChatMessage(role: string, text: string, imageUrl: string | null = null): DbMessage {
    const db = getDb();
    const result = db.runSync(
        'INSERT INTO chat_messages (role, text, image_url) VALUES (?, ?, ?)',
        [role, text, imageUrl]
    );
    const message = db.getFirstSync<DbMessage>('SELECT * FROM chat_messages WHERE id = ?', [result.lastInsertRowId]);
    if (!message) throw new Error('Failed to retrieve inserted message');
    return message;
}

export function clearChatMessages(): void {
    const db = getDb();
    db.runSync('DELETE FROM chat_messages');
    db.runSync(
        'INSERT INTO chat_messages (role, text) VALUES (?, ?)',
        ['ai', 'Hello. I am your medical assistant. You can upload an image of a symptom, record a voice note, or type your question below.']
    );
}
