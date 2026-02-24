import { getDb } from './connection';

export async function initDatabase() {
  const db = getDb();

  db.execSync(`PRAGMA journal_mode = WAL;`);
  db.execSync(`PRAGMA foreign_keys = ON;`);

  db.execSync(`
        CREATE TABLE IF NOT EXISTS profile (
          id INTEGER PRIMARY KEY DEFAULT 1,
          name TEXT NOT NULL DEFAULT 'Sarah J.',
          email TEXT DEFAULT 'sarah.j@email.com',
          phone TEXT DEFAULT '+1 (555) 123-4567',
          date_of_birth TEXT DEFAULT '1990-03-15',
          blood_type TEXT DEFAULT 'O+',
          allergies TEXT DEFAULT 'Penicillin, Peanuts',
          emergency_contact TEXT DEFAULT 'John J. - (555) 987-6543',
          avatar_url TEXT DEFAULT '/images/profile-avatar.jpg',
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);
  db.execSync(`
        CREATE TABLE IF NOT EXISTS records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          description TEXT,
          date TEXT NOT NULL,
          file_url TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);
  db.execSync(`
        CREATE TABLE IF NOT EXISTS schedule (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          doctor TEXT,
          type TEXT NOT NULL,
          date TEXT NOT NULL,
          time TEXT NOT NULL,
          location TEXT,
          notes TEXT,
          completed INTEGER DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);
  db.execSync(`
        CREATE TABLE IF NOT EXISTS chat_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          role TEXT NOT NULL,
          text TEXT NOT NULL,
          image_url TEXT,
          timestamp TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);

  // Initialize default profile if it doesn't exist
  const result = db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM profile');
  if (result?.count === 0) {
    db.runSync(`INSERT INTO profile (id) VALUES (1)`);
  }

  return db;
}
