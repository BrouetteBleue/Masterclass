import * as FileSystem from 'expo-file-system/legacy';
import {db} from '@/functions/Main';
import {toAbsolute} from '@/functions/paths';

// Paths in the database are relative to the document directory
async function getFolderRow(folderId: number): Promise<FolderType> {
  const folder = await db.getFirstAsync<FolderType>(
    'SELECT * FROM folders WHERE id = ?',
    [folderId],
  );
  if (!folder) {
    throw new Error('Dossier introuvable');
  }
  return folder;
}

async function assertValidNewPath(name: string, path: string) {
  if (!name || name.includes('/')) {
    throw new Error('Nom de dossier invalide');
  }
  const {exists} = await FileSystem.getInfoAsync(toAbsolute(path));
  if (exists) {
    throw new Error('Un dossier porte déjà ce nom');
  }
}

// create a folder in the app's document directory and insert it into the database
export default async function createFolder(
  name: string,
  parent_id: number | null,
): Promise<void> {
  const parentPath =
    parent_id === null ? '' : (await getFolderRow(parent_id)).path;
  const path = `${parentPath}${name}/`;

  await assertValidNewPath(name, path);
  await FileSystem.makeDirectoryAsync(toAbsolute(path), {intermediates: true});
  await db.runAsync(
    'INSERT INTO folders (name, date, path, parent_id) VALUES (?, ?, ?, ?)',
    [name, new Date().toISOString().split('T')[0], path, parent_id],
  );
}

export async function getFolderInfo(folderId: number): Promise<FolderType> {
  const folder = await getFolderRow(folderId);
  return {...folder, path: toAbsolute(folder.path)};
}

// delete a folder with everything it contains
export async function deleteFolder(folderId: number): Promise<void> {
  const {path} = await getFolderRow(folderId);

  // thumbnails are stored outside of the folder
  const thumbnails = await db.getAllAsync<{thumbnail: string}>(
    `SELECT files.thumbnail FROM files
     JOIN folders ON files.folder_id = folders.id
     WHERE files.thumbnail IS NOT NULL
       AND substr(folders.path, 1, length(?)) = ?`,
    [path, path],
  );

  await FileSystem.deleteAsync(toAbsolute(path), {idempotent: true});
  for (const {thumbnail} of thumbnails) {
    await FileSystem.deleteAsync(toAbsolute(thumbnail), {idempotent: true});
  }
  // subfolders and files rows are removed by ON DELETE CASCADE
  await db.runAsync('DELETE FROM folders WHERE id = ?', [folderId]);
}

export async function renameFolder(
  folderId: number,
  newName: string,
): Promise<void> {
  const {path: oldPath, name: oldName} = await getFolderRow(folderId);
  if (newName === oldName) {
    return;
  }

  const parentPath = oldPath.slice(0, oldPath.length - oldName.length - 1);
  const newPath = `${parentPath}${newName}/`;

  await assertValidNewPath(newName, newPath);
  await FileSystem.moveAsync({
    from: toAbsolute(oldPath).replace(/\/$/, ''),
    to: toAbsolute(newPath).replace(/\/$/, ''),
  });

  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE folders SET name = ? WHERE id = ?', [
      newName,
      folderId,
    ]);
    // the folder itself and all its subfolders
    await db.runAsync(
      `UPDATE folders SET path = ? || substr(path, length(?) + 1)
       WHERE substr(path, 1, length(?)) = ?`,
      [newPath, oldPath, oldPath, oldPath],
    );
  });
}
