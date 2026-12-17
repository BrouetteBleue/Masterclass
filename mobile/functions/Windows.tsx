import {db} from '@/functions/Main';

export async function insertWindow(name: string, url: string, preview: string) {
  await db.runAsync(
    'INSERT INTO windows (name, url, preview, date) VALUES (?, ?, ?, ?)',
    [name, url, preview, new Date().toISOString()],
  );
}

export function getWindows(): Promise<BrowserWindow[]> {
  return db.getAllAsync<BrowserWindow>('SELECT * FROM windows');
}
