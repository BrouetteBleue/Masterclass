import * as FileSystem from 'expo-file-system/legacy';
import {db} from '@/functions/Main';
import {toAbsolute, toRelative} from '@/functions/paths';
import {getFileUri} from '@/utils/utils';

type FileRow = Omit<FileType, 'folder_path'> & {folder_path: string | null};

const SELECT_FILES = `
  SELECT files.*, folders.path AS folder_path
  FROM files
  LEFT JOIN folders ON files.folder_id = folders.id
`;

const toFile = (row: FileRow): FileType => ({
  ...row,
  folder_path: toAbsolute(row.folder_path ?? ''),
  thumbnail: row.thumbnail && toAbsolute(row.thumbnail),
});

// get the folders and / or the files of a folder (null = root)
export function fetchFiles(
  folderId: number | null,
  type: 'folders',
): Promise<FolderType[]>;
export function fetchFiles(
  folderId: number | null,
  type: 'files',
): Promise<FileType[]>;
export function fetchFiles(
  folderId: number | null,
  type?: 'all',
): Promise<(FileType | FolderType)[]>;
export async function fetchFiles(
  folderId: number | null,
  type: 'all' | 'folders' | 'files' = 'all',
): Promise<(FileType | FolderType)[]> {
  const folders: FolderType[] = [];
  const files: FileType[] = [];

  // "IS ?" matches NULL as well as an id
  if (type !== 'files') {
    const rows = await db.getAllAsync<FolderType>(
      'SELECT * FROM folders WHERE parent_id IS ? ORDER BY position, id',
      [folderId],
    );
    folders.push(...rows.map(row => ({...row, path: toAbsolute(row.path)})));
  }
  if (type !== 'folders') {
    const rows = await db.getAllAsync<FileRow>(
      `${SELECT_FILES} WHERE files.folder_id IS ? ORDER BY files.position, files.id`,
      [folderId],
    );
    files.push(...rows.map(toFile));
  }

  return [...folders, ...files];
}

export async function getFile(id: number): Promise<FileType> {
  const row = await db.getFirstAsync<FileRow>(
    `${SELECT_FILES} WHERE files.id = ?`,
    [id],
  );
  if (!row) {
    throw new Error('Fichier introuvable');
  }
  return toFile(row);
}

// insert file into database, at the end of its folder; returns its id
export async function insertFile(data: NewFile): Promise<number> {
  const {lastInsertRowId} = await db.runAsync(
    `INSERT INTO files (name, folder_id, thumbnail, date, duration, size, extension, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM files WHERE folder_id IS ?))`,
    [
      data.name,
      data.folder_id,
      data.thumbnail && toRelative(data.thumbnail),
      data.date,
      data.duration,
      data.size,
      data.extension,
      data.folder_id,
    ],
  );
  return lastInsertRowId;
}

// update a file in the database, and rename or move it on the disk if needed
export async function updateFile(
  oldData: FileType,
  newData: FileType,
): Promise<void> {
  const oldUri = getFileUri(oldData);
  const newUri = getFileUri(newData);

  if (!newData.name || newData.name.includes('/')) {
    throw new Error('Nom de fichier invalide');
  }

  if (oldUri !== newUri) {
    const {exists} = await FileSystem.getInfoAsync(newUri);
    if (exists) {
      throw new Error('Un fichier porte déjà ce nom');
    }
    await FileSystem.moveAsync({from: oldUri, to: newUri});
  }

  await db.runAsync(
    'UPDATE files SET name = ?, folder_id = ?, thumbnail = ?, date = ?, duration = ?, size = ?, extension = ? WHERE id = ?',
    [
      newData.name,
      newData.folder_id,
      newData.thumbnail && toRelative(newData.thumbnail),
      newData.date,
      newData.duration,
      newData.size,
      newData.extension,
      newData.id,
    ],
  );
}

export async function deleteFile(fileId: number): Promise<void> {
  const file = await getFile(fileId);

  await FileSystem.deleteAsync(getFileUri(file), {idempotent: true});
  if (file.thumbnail) {
    await FileSystem.deleteAsync(file.thumbnail, {idempotent: true});
  }
  await db.runAsync('DELETE FROM files WHERE id = ?', [fileId]);
}
