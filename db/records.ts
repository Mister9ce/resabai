import { getDb } from './connection';

export interface DbRecord {
    id: number;
    title: string;
    category: string;
    description: string | null;
    date: string;
    file_url: string | null;
    created_at: string;
}

export function getRecords(category: string = 'all'): DbRecord[] {
    if (category && category !== 'all') {
        return getDb().getAllSync<DbRecord>(
            'SELECT * FROM records WHERE category = ? ORDER BY date DESC', [category]
        );
    }
    return getDb().getAllSync<DbRecord>('SELECT * FROM records ORDER BY date DESC');
}

export function addRecord(data: Omit<DbRecord, 'id' | 'created_at'>): DbRecord {
    const db = getDb();
    const result = db.runSync(
        'INSERT INTO records (title, category, description, date, file_url) VALUES (?, ?, ?, ?, ?)',
        [data.title, data.category, data.description ?? null, data.date, data.file_url ?? null]
    );
    const record = db.getFirstSync<DbRecord>('SELECT * FROM records WHERE id = ?', [result.lastInsertRowId]);
    if (!record) throw new Error('Failed to retrieve created record');
    return record;
}

export function deleteRecord(id: number): void {
    getDb().runSync('DELETE FROM records WHERE id = ?', [id]);
}
