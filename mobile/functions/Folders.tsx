import * as FileSystem from 'expo-file-system';
import {db} from '@/functions/Main';

// Function to create a folder in the app's document directory and insert it into the database
export default function createFolder(
  name: string,
  parent_id: number | null,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let folderPath;

    // if parent_id is null, create the folder in the root directory
    if (parent_id === null) {
      folderPath = `${FileSystem.documentDirectory}${name}/`;
      createFolderInFileSystemAndDB(folderPath, name, null, resolve, reject);
    } else {
      // else get the parent folder path from the database
      db.transaction(tx => {
        tx.executeSql(
          'SELECT * FROM folders WHERE id = ?',
          [parent_id],
          (tx, results) => {
            if (results.rows.length > 0) {
              const parentFolderPath = results.rows.item(0).path;
              folderPath = `${parentFolderPath}${name}/`;
              createFolderInFileSystemAndDB(
                folderPath,
                name,
                parent_id,
                resolve,
                reject,
              );
            } else {
              reject(new Error('Parent folder not found'));
            }
          },
          (tx, error) => {
            reject(error);
            return false;
          },
        );
      });
    }
  });
}

function createFolderInFileSystemAndDB(
  folderPath: string,
  name: string,
  parent_id: number | null,
  resolve: any,
  reject: any,
) {
  // create the folder into the file system
  FileSystem.makeDirectoryAsync(folderPath, {intermediates: true})
    .then(() => {
      // insert into the database
      const now = new Date().toISOString().split('T')[0];
      db.transaction(tx => {
        tx.executeSql(
          'INSERT INTO folders (name, date, path, parent_id) VALUES (?, ?, ?, ?)',
          [name, now, folderPath, parent_id],
          (_, results) => {
            if (results.rowsAffected > 0) {
              console.log('Folder inserted into database successfully');
              resolve();
            } else {
              console.error('Failed to insert folder into database');
              reject(new Error('Failed to insert folder into database'));
            }
          },
          (tx, error) => {
            reject(error);
            return false;
          },
        );
      });
    })
    .catch(err => {
      reject(err);
    });
}

export function getFolderInfo(folderId: number): Promise<any> {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'SELECT * FROM folders WHERE id = ?',
        [folderId],
        (_, result) => resolve(result.rows.item(0)),
        (_, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}
