/**
 * Single shared expo-sqlite connection for resabai.db.
 *
 * IMPORTANT: expo-sqlite on Android will throw a NullPointerException
 * (NativeDatabase.prepareSync) when multiple openDatabaseSync() calls
 * compete on the same database file. Every module MUST import `getDb()`
 * from here instead of calling openDatabaseSync directly.
 */
import * as SQLite from 'expo-sqlite';

let _db: SQLite.SQLiteDatabase | null = null;

export function getDb(): SQLite.SQLiteDatabase {
    if (!_db) {
        _db = SQLite.openDatabaseSync('resabai.db');
    }
    return _db;
}
