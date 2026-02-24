import { getDb } from './connection';

export interface DbSchedule {
    id: number;
    title: string;
    doctor: string | null;
    type: string;
    date: string;
    time: string;
    location: string | null;
    notes: string | null;
    completed: number;
    created_at: string;
}

export function getScheduleItems(): DbSchedule[] {
    return getDb().getAllSync<DbSchedule>(
        'SELECT * FROM schedule ORDER BY date ASC, time ASC'
    );
}

export function addScheduleItem(data: Omit<DbSchedule, 'id' | 'completed' | 'created_at'>): DbSchedule {
    const db = getDb();
    const result = db.runSync(
        'INSERT INTO schedule (title, doctor, type, date, time, location, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [data.title, data.doctor ?? null, data.type, data.date, data.time, data.location ?? null, data.notes ?? null]
    );
    const item = db.getFirstSync<DbSchedule>('SELECT * FROM schedule WHERE id = ?', [result.lastInsertRowId]);
    if (!item) throw new Error('Failed to retrieve created schedule item');
    return item;
}

export function toggleScheduleItem(id: number, currentStatus: number): void {
    getDb().runSync('UPDATE schedule SET completed = ? WHERE id = ?', [currentStatus ? 0 : 1, id]);
}

export function deleteScheduleItem(id: number): void {
    getDb().runSync('DELETE FROM schedule WHERE id = ?', [id]);
}
