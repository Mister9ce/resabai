import { getDb } from './connection';

export interface DbProfile {
    id: number;
    name: string;
    email: string;
    phone: string;
    date_of_birth: string;
    blood_type: string;
    allergies: string;
    emergency_contact: string;
    avatar_url: string;
    updated_at: string;
}

export function getProfile(): DbProfile | null {
    return getDb().getFirstSync<DbProfile>('SELECT * FROM profile WHERE id = 1') ?? null;
}

export function updateProfile(updates: Partial<DbProfile>): DbProfile | null {
    const allowedFields = [
        'name', 'email', 'phone', 'date_of_birth',
        'blood_type', 'allergies', 'emergency_contact', 'avatar_url',
    ] as const;
    const updateFields: string[] = [];
    const values: any[] = [];
    for (const field of allowedFields) {
        if (updates[field] !== undefined) {
            updateFields.push(`${field} = ?`);
            values.push(updates[field]);
        }
    }
    if (updateFields.length === 0) throw new Error('No valid fields to update');
    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(1);
    getDb().runSync(`UPDATE profile SET ${updateFields.join(', ')} WHERE id = ?`, values);
    return getProfile();
}
