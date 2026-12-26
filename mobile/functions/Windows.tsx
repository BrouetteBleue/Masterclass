import * as FileSystem from 'expo-file-system/legacy';
import {db} from '@/functions/Main';
import {PREVIEWS, toAbsolute} from '@/functions/paths';

// A tab of the browser, saved in the "windows" table so tabs survive a restart
export type BrowserTab = {
  id: number;
  title: string;
  url: string; // '' for a new tab, which shows the start page
  preview: string | null; // screenshot of the page, relative to the document directory
};

type WindowRow = {
  id: number;
  name: string | null;
  url: string | null;
  preview: string | null;
};

const toTab = (row: WindowRow): BrowserTab => ({
  id: row.id,
  title: row.name ?? '',
  url: row.url ?? '',
  // older rows hold placeholder text instead of a screenshot
  preview: row.preview?.startsWith(PREVIEWS) ? row.preview : null,
});

export async function getTabs(): Promise<BrowserTab[]> {
  const rows = await db.getAllAsync<WindowRow>(
    'SELECT id, name, url, preview FROM windows ORDER BY id',
  );
  return rows.map(toTab);
}

export async function insertTab(url = ''): Promise<BrowserTab> {
  const {lastInsertRowId} = await db.runAsync(
    'INSERT INTO windows (name, url, preview, date) VALUES (?, ?, NULL, ?)',
    ['', url, new Date().toISOString()],
  );
  return {id: lastInsertRowId, title: '', url, preview: null};
}

export async function updateTab(
  id: number,
  fields: Partial<Omit<BrowserTab, 'id'>>,
): Promise<void> {
  const columns = {
    name: fields.title,
    url: fields.url,
    preview: fields.preview,
  };
  const entries = Object.entries(columns).filter(([, v]) => v !== undefined);
  if (entries.length === 0) {
    return;
  }
  await db.runAsync(
    `UPDATE windows SET ${entries.map(([k]) => `${k} = ?`).join(', ')}, date = ? WHERE id = ?`,
    [...entries.map(([, v]) => v ?? null), new Date().toISOString(), id],
  );
}

export async function deleteTab(tab: BrowserTab): Promise<void> {
  await db.runAsync('DELETE FROM windows WHERE id = ?', [tab.id]);
  await deletePreview(tab.preview);
}

// every tab closed: a single empty one is left, and returned
export async function closeAllTabs(): Promise<BrowserTab> {
  const tabs = await getTabs();
  await db.runAsync('DELETE FROM windows');
  await Promise.all(tabs.map(tab => deletePreview(tab.preview)));
  return insertTab();
}

export async function deletePreview(preview: string | null): Promise<void> {
  if (preview) {
    await FileSystem.deleteAsync(toAbsolute(preview), {idempotent: true});
  }
}

// keep a screenshot taken in the cache: move it next to the other previews
export async function savePreview(
  tabId: number,
  tmpUri: string,
): Promise<string> {
  const preview = `${PREVIEWS}tab-${tabId}-${Date.now()}.jpg`;
  await FileSystem.moveAsync({from: tmpUri, to: toAbsolute(preview)});
  return preview;
}
