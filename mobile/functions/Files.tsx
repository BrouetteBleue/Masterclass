import {db} from '@/functions/Main';
import * as FileSystem from 'expo-file-system';

export function fetchFiles(
  folderId: number | null,
  type: 'all' | 'folders' | 'files' = 'all',
): Promise<(FileType | FolderType)[]> {
  return new Promise((resolve, reject) => {
    let filesQuery = '';
    let foldersQuery = '';
    let queryParams: number[] = [];

    if (folderId === null) {
      filesQuery = `
        SELECT files.*, folders.path AS folder_path
        FROM files 
        LEFT JOIN folders ON files.folder_id = folders.id 
        WHERE files.folder_id IS NULL
      `;
      foldersQuery = 'SELECT * FROM folders WHERE parent_id IS NULL';
    } else {
      filesQuery = `
        SELECT files.*, folders.path AS folder_path
        FROM files 
        LEFT JOIN folders ON files.folder_id = folders.id 
        WHERE files.folder_id = ?
      `;
      foldersQuery = 'SELECT * FROM folders WHERE parent_id = ?';
      queryParams = [folderId];
    }

    db.transaction(tx => {
      if (type === 'all' || type === 'folders') {
        // get folders
        tx.executeSql(
          foldersQuery,
          queryParams,
          (_, foldersResult) => {
            const foldersArray: FolderType[] = [];
            for (let i = 0; i < foldersResult.rows.length; i++) {
              foldersArray.push(foldersResult.rows.item(i) as FolderType);
            }

            if (type === 'folders') {
              resolve(foldersArray);
            } else {
              // get files
              tx.executeSql(
                filesQuery,
                queryParams,
                (_, filesResult) => {
                  let filesArray: FileType[] = [];
                  for (let i = 0; i < filesResult.rows.length; i++) {
                    let file = filesResult.rows.item(i) as FileType;
                    if (file.folder_id === null) {
                      file.folder_path = FileSystem.documentDirectory || '';
                    }
                    filesArray.push(file);
                  }

                  const combinedResults = (
                    foldersArray as (FolderType | FileType)[]
                  ).concat(filesArray);
                  resolve(combinedResults);
                },
                (_, error) => {
                  reject(error);
                  return false;
                },
              );
            }
          },
          (_, error) => {
            reject(error);
            return false;
          },
        );
      } else if (type === 'files') {
        tx.executeSql(
          filesQuery,
          queryParams,
          (_, filesResult) => {
            let filesArray: FileType[] = [];
            for (let i = 0; i < filesResult.rows.length; i++) {
              let file = filesResult.rows.item(i) as FileType;
              if (file.folder_id === null) {
                file.folder_path = FileSystem.documentDirectory || ''; // be sure that documentDirectory is not undefined
              }
              filesArray.push(file);
            }
            resolve(filesArray);
          },
          (_, error) => {
            reject(error);
            return false;
          },
        );
      }
    });
  });
}

export function getAll(): Promise<FileType[]> {
  console.log('GET ALL');
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        `SELECT files.*, folders.path AS folderPath 
         FROM files 
         LEFT JOIN folders ON files.folder_id = folders.id`,
        [],
        (_, result) => {
          const filesArray = [];
          for (let i = 0; i < result.rows.length; i++) {
            filesArray.push(result.rows.item(i));
          }
          console.log('RESULTAT : ' + result.rows.item(7).name);
          resolve(filesArray);
        },
        (_, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}

// insert file into database
export function insertFile(data: NewFile): Promise<void> {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'INSERT INTO files (name, folder_id, thumbnail, date, duration, size, extension) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          data.name,
          data.folder_id,
          data.thumbnail,
          data.date,
          data.duration,
          data.size,
          data.extension,
        ],
        () => {
          resolve();
        },
        (tx, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}

// update file in database
export function updateFile(
  oldData: FileType,
  newData: FileType,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const oldFilePath =
      oldData.folder_path + oldData.name + '.' + oldData.extension;
    const newFilePath =
      newData.folder_path + newData.name + '.' + newData.extension;

    const fileMovedOrRenamed = oldFilePath !== newFilePath;

    const updateDatabase = () => {
      db.transaction(tx => {
        tx.executeSql(
          'UPDATE files SET name = ?, folder_id = ?, thumbnail = ?, date = ?, duration = ?, size = ?, extension = ? WHERE id = ?',
          [
            newData.name,
            newData.folder_id,
            newData.thumbnail,
            newData.date,
            newData.duration,
            newData.size,
            newData.extension,
            newData.id,
          ],
          () => {
            resolve();
          },
          (tx, error) => {
            reject(error);
            return false;
          },
        );
      });
    };

    if (fileMovedOrRenamed) {
      FileSystem.moveAsync({
        from: oldFilePath,
        to: newFilePath,
      })
        .then(() => {
          updateDatabase();
        })
        .catch(error => {
          console.log('Error moving file:', error);
          reject(error);
        });
    } else {
      updateDatabase();
    }
  });
}

// get thumbnail from database
export function getThumbnail(id: number): Promise<string> {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'SELECT thumbnail FROM files WHERE id = ?',
        [id],
        (_, result) => {
          resolve(result.rows.item(0).thumbnail);
        },
        (_, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}

export function getFile(id: number): Promise<FileType> {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        `SELECT files.*, folders.path AS folderPath 
         FROM files 
         LEFT JOIN folders ON files.folder_id = folders.id 
         WHERE files.id = ?`,
        [id],
        (_, result) => {
          if (result.rows.item(0).folder_path === null) {
            result.rows.item(0).folder_path =
              FileSystem.documentDirectory || '';
          }
          resolve(result.rows.item(0));
        },
        (_, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}

export function deleteFile(fileId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    db.transaction(
      tx => {
        tx.executeSql(
          `SELECT files.*, folders.path AS folderPath 
         FROM files 
         LEFT JOIN folders ON files.folder_id = folders.id 
         WHERE files.id = ?`,
          [fileId],
          (_, result) => {
            if (result.rows.length === 0) {
              reject(new Error('Folder not found'));
              return;
            }
            const folderPath =
              result.rows.item(0).folderPath === null
                ? FileSystem.documentDirectory || ''
                : result.rows.item(0).folderPath;
            const filePath = folderPath + result.rows.item(0).name;

            FileSystem.deleteAsync(filePath, {idempotent: true})
              .then(() => {
                db.transaction(tx2 => {
                  tx2.executeSql(
                    'DELETE FROM files WHERE id = ?',
                    [fileId],
                    (_, results) => {
                      if (results.rowsAffected > 0) {
                        resolve();
                      } else {
                        reject(
                          new Error('Failed to delete folder from database'),
                        );
                      }
                    },
                    (tx2, error) => {
                      reject(error);
                      return false;
                    },
                  );
                });
              })
              .catch(err => {
                reject(err);
              });
          },
          (_, error) => {
            reject(error);
            return false;
          },
        );
      },
      error => {
        reject(error);
      },
    );
  });
}
