import * as FileSystem from 'expo-file-system/legacy';
import {openDatabaseSync} from 'expo-sqlite';
import {PREVIEWS, THUMBNAILS, toAbsolute} from '@/functions/paths';

export const db = openDatabaseSync('files.db');

// Order chosen by the user in each folder (added after the first version):
// the folders start sorted by name, the files by date of addition.
async function addPositions() {
  const columns = await db.getAllAsync<{name: string}>(
    "SELECT name FROM pragma_table_info('files')",
  );
  if (columns.some(({name}) => name === 'position')) {
    return;
  }
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      ALTER TABLE files ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE folders ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
      UPDATE files SET position = id;
      UPDATE folders SET position = (
        SELECT COUNT(*) FROM folders AS other
        WHERE other.parent_id IS folders.parent_id
          AND (other.name < folders.name
            OR (other.name = folders.name AND other.id < folders.id))
      );
    `);
  });
}

// Effects (slowed + reverb...) go through the downloads list: what was made
// (a download or an effect), the sound it was made from and its settings
async function addEffectColumns() {
  const columns = await db.getAllAsync<{name: string}>(
    "SELECT name FROM pragma_table_info('downloads')",
  );
  if (columns.some(({name}) => name === 'kind')) {
    return;
  }
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      ALTER TABLE downloads ADD COLUMN kind TEXT NOT NULL DEFAULT 'download';
      ALTER TABLE downloads ADD COLUMN source_id INTEGER
        REFERENCES files(id) ON DELETE SET NULL;
      ALTER TABLE downloads ADD COLUMN settings TEXT;
    `);
  });
}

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

    -- every download asked in the browser, kept as a history
    CREATE TABLE IF NOT EXISTS downloads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL,
      title TEXT NOT NULL,
      extension TEXT NOT NULL,
      folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
      status TEXT NOT NULL,
      server_id TEXT,
      file_id INTEGER REFERENCES files(id) ON DELETE SET NULL,
      error TEXT,
      date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS windows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      url TEXT,
      preview TEXT,
      date TEXT
    );
  `);

  await addPositions();
  await addEffectColumns();

  for (const directory of [THUMBNAILS, PREVIEWS]) {
    const path = toAbsolute(directory);
    const {exists} = await FileSystem.getInfoAsync(path);
    if (!exists) {
      await FileSystem.makeDirectoryAsync(path, {intermediates: true});
    }
  }
}
