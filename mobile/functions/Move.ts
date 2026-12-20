// Move a file or a folder of the library into another folder.
import {updateFile} from '@/functions/Files';
import {db} from '@/functions/Main';
import {getFolderInfo, moveFolder} from '@/functions/Folders';
import {getFreeName} from '@/functions/Media';
import {ROOT} from '@/functions/paths';
import {isFile} from '@/utils/utils';

// a name already taken in the target folder becomes name(1), name(2)...
const moveFile = async (file: FileType, targetId: number | null) => {
  if (file.folder_id === targetId) {
    return;
  }
  const folderPath =
    targetId === null ? ROOT : (await getFolderInfo(targetId)).path;
  const name = await getFreeName(folderPath, file.name, file.extension);
  await updateFile(file, {
    ...file,
    name,
    folder_id: targetId,
    folder_path: folderPath,
  });
  // at the end of the target folder
  await db.runAsync(
    `UPDATE files SET position = (
       SELECT COALESCE(MAX(position), 0) + 1 FROM files WHERE folder_id IS ?
     ) WHERE id = ?`,
    [targetId, file.id],
  );
};

// targetId null = root of the library
export const moveItem = (
  item: FileType | FolderType,
  targetId: number | null,
): Promise<void> =>
  isFile(item) ? moveFile(item, targetId) : moveFolder(item.id, targetId);

// folder that contains the item (null = root)
export const getParentId = (item: FileType | FolderType) =>
  isFile(item) ? item.folder_id : item.parent_id;

// save the order of the folders or of the files of a folder, first to last
export const saveOrder = (items: (FileType | FolderType)[]) =>
  db.withTransactionAsync(async () => {
    for (const [position, item] of items.entries()) {
      await db.runAsync(
        `UPDATE ${isFile(item) ? 'files' : 'folders'} SET position = ? WHERE id = ?`,
        [position, item.id],
      );
    }
  });
