import * as FileSystem from 'expo-file-system/legacy';
import {openDatabaseSync} from 'expo-sqlite';
import {PREVIEWS, THUMBNAILS, toAbsolute} from '@/functions/paths';

export const db = openDatabaseSync('files.db');

// Create the tables and the directories the app needs, safe to call at every launch
export async function initStorage(): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      parent_id INTEGER REFERENCES folders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      folder_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
      thumbnail TEXT,
      date TEXT NOT NULL,
      duration REAL NOT NULL DEFAULT 0,
      size INTEGER NOT NULL DEFAULT 0,
      extension TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS windows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      url TEXT,
      preview TEXT,
      date TEXT
    );
  `);

  for (const directory of [THUMBNAILS, PREVIEWS]) {
    const path = toAbsolute(directory);
    const {exists} = await FileSystem.getInfoAsync(path);
    if (!exists) {
      await FileSystem.makeDirectoryAsync(path, {intermediates: true});
    }
  }
}
