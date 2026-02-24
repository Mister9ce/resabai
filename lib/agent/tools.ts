/**
 * Built-in agent tools for ResabAI
 * All tools use the shared DB connection from db/connection.ts
 */
import { getDb } from '../../db/connection';
import { registerTool } from './AgentLoop';
import { useRagStore } from '../rag/RagStore';
import { useDataRefresh } from '../state/DataRefresh';

export function registerAllTools() {
    // ── Date/Time ──────────────────────────────────────────────────────────────
    registerTool({
        name: 'get_current_date',
        description: 'Returns the current date and time. Use when the user asks about dates, days, or time.',
        parameters: {},
        execute: async () => new Date().toLocaleString('en-AU', {
            weekday: 'long', year: 'numeric', month: 'long',
            day: 'numeric', hour: '2-digit', minute: '2-digit',
        }),
    });

    // ── Add Schedule Item ───────────────────────────────────────────────────────
    registerTool({
        name: 'add_schedule_item',
        description: 'Add an appointment, reminder, or scheduled item. Use when user says "schedule", "book", "remind me", etc.',
        parameters: {
            title: { type: 'string', description: 'Title of the appointment', required: true },
            date: { type: 'string', description: 'Date in YYYY-MM-DD format', required: true },
            time: { type: 'string', description: 'Time in HH:MM format (24h)', required: true },
            doctor: { type: 'string', description: 'Doctor or provider name' },
            type: { type: 'string', description: 'appointment | reminder | lab | prescription | other' },
            location: { type: 'string', description: 'Location or clinic name' },
            notes: { type: 'string', description: 'Additional notes' },
        },
        execute: async (p) => {
            try {
                getDb().runSync(
                    `INSERT INTO schedule (title, doctor, type, date, time, location, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [p.title ?? 'Appointment', p.doctor ?? '', p.type ?? 'appointment',
                    p.date ?? new Date().toISOString().slice(0, 10), p.time ?? '09:00',
                    p.location ?? '', p.notes ?? '']
                );
                useDataRefresh.getState().bumpSchedule();
                return `✅ Added "${p.title}" on ${p.date} at ${p.time}.`;
            } catch (e) { return `Failed to add: ${e}`; }
        },
    });

    // ── Search Schedule ─────────────────────────────────────────────────────────
    registerTool({
        name: 'search_schedule',
        description: 'Search upcoming appointments. Use when user asks what appointments they have.',
        parameters: {
            query: { type: 'string', description: 'Search term — title or doctor name' },
        },
        execute: async (p) => {
            try {
                const rows = getDb().getAllSync<any>(
                    `SELECT title, doctor, date, time, type, location FROM schedule
                     WHERE (title LIKE ? OR doctor LIKE ?) AND completed = 0
                     ORDER BY date ASC, time ASC LIMIT 10`,
                    [`%${p.query ?? ''}%`, `%${p.query ?? ''}%`]
                );
                if (!rows.length) return 'No upcoming appointments found.';
                return rows.map((r: any) =>
                    `📅 ${r.date} ${r.time} — ${r.title}${r.doctor ? ` with ${r.doctor}` : ''}${r.location ? ` @ ${r.location}` : ''}`
                ).join('\n');
            } catch (e) { return `Search failed: ${e}`; }
        },
    });

    // ── Query Medical Records ───────────────────────────────────────────────────
    registerTool({
        name: 'query_medical_records',
        description: 'Search user medical records and health history.',
        parameters: {
            query: { type: 'string', description: 'Search term' },
            category: { type: 'string', description: 'lab | prescription | diagnosis | imaging | visit | vaccination | other' },
        },
        execute: async (p) => {
            try {
                let sql = `SELECT title, category, date, description FROM records WHERE 1=1`;
                const args: any[] = [];
                if (p.query) { sql += ` AND (title LIKE ? OR description LIKE ?)`; args.push(`%${p.query}%`, `%${p.query}%`); }
                if (p.category) { sql += ` AND category = ?`; args.push(p.category); }
                sql += ` ORDER BY date DESC LIMIT 10`;
                const rows = getDb().getAllSync<any>(sql, args);
                if (!rows.length) return 'No matching medical records found.';
                return rows.map((r: any) =>
                    `📋 [${r.category}] ${r.title} (${r.date})${r.description ? `: ${r.description}` : ''}`
                ).join('\n');
            } catch (e) { return `Query failed: ${e}`; }
        },
    });

    // ── Get User Profile ────────────────────────────────────────────────────────
    registerTool({
        name: 'get_user_profile',
        description: 'Get user profile: name, blood type, allergies, emergency contacts.',
        parameters: {},
        execute: async () => {
            try {
                const p = getDb().getFirstSync<any>(`SELECT * FROM profile WHERE id = 1`);
                if (!p) return 'No profile found.';
                return `Patient: ${p.name} | DOB: ${p.date_of_birth} | Blood: ${p.blood_type} | Allergies: ${p.allergies} | Emergency: ${p.emergency_contact}`;
            } catch (e) { return `Profile query failed: ${e}`; }
        },
    });

    // ── Search Knowledge Base (RAG) ─────────────────────────────────────────────
    registerTool({
        name: 'search_knowledge_base',
        description: 'Search uploaded medical documents for relevant information.',
        parameters: {
            query: { type: 'string', description: 'Search query', required: true },
        },
        execute: async (p) => {
            try {
                const chunks = await useRagStore.getState().search(p.query, 3);
                if (!chunks.length) return 'No relevant information found.';
                return chunks.map((c, i) => `[${i + 1}] ${c.text}`).join('\n\n');
            } catch (e) { return `Search failed: ${e}`; }
        },
    });
}
