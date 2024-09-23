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

export function deleteFolder(folderId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    db.transaction(
      tx => {
        tx.executeSql(
          'SELECT * FROM folders WHERE id = ?',
          [folderId],
          (_, result) => {
            if (result.rows.length === 0) {
              reject(new Error('Folder not found'));
              return;
            }

            const folderPath = result.rows.item(0).path;

            FileSystem.deleteAsync(folderPath, {idempotent: true})
              .then(() => {
                db.transaction(tx2 => {
                  tx2.executeSql(
                    'DELETE FROM folders WHERE id = ?',
                    [folderId],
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

export function renameFolder(folderId: number, newName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    db.transaction(
      tx => {
        // get the folder to rename
        tx.executeSql(
          'SELECT * FROM folders WHERE id = ?',
          [folderId],
          async (_, result) => {
            if (result.rows.length === 0) {
              reject(new Error('Folder not found'));
              return;
            }

            const folderPath = result.rows.item(0).path;
            const cleanFolderPath = folderPath.replace(/\/+$/, ''); // delete ending trailing slashe
            const parentPath = cleanFolderPath.substring(
              0,
              cleanFolderPath.lastIndexOf('/') + 1,
            );
            const newPath = `${parentPath}${newName}/`;

            console.log('Renaming folder path:', folderPath);
            console.log('New folder path:', newPath);

            try {
              // rename the folder in the file system
              await FileSystem.moveAsync({
                from: cleanFolderPath,
                to: newPath,
              });

              await updateFolderPathInDB(folderId, newPath, newName);

              // 1. get all subfolders whose path starts with `folderPath`
              const subFoldersResult = await getSubFolders(folderPath);

              // 2. for each subfolder, update the path in the database
              await Promise.all(
                subFoldersResult.map(async (subFolder: any) => {
                  const newSubFolderPath = subFolder.path.replace(
                    folderPath,
                    newPath,
                  );
                  await updateFolderPathInDB(
                    subFolder.id,
                    newSubFolderPath,
                    subFolder.name,
                  );
                }),
              );

              resolve();
            } catch (err) {
              reject(err);
            }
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

// function to update the path of a folder in the database
async function updateFolderPathInDB(
  folderId: number,
  newPath: string,
  newName: string,
) {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'UPDATE folders SET path = ?, name = ? WHERE id = ?',
        [newPath, newName, folderId],
        (_, result) => {
          if (result.rowsAffected > 0) {
            resolve(true);
          } else {
            reject(new Error('Failed to update folder in database'));
          }
        },
        (_, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}

// function to get all subfolders of a folder
function getSubFolders(folderPath: string): Promise<any[]> {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'SELECT * FROM folders WHERE path LIKE ?',
        [`${folderPath}%`],
        (_, result) => {
          const subFolders = [];
          for (let i = 0; i < result.rows.length; i++) {
            subFolders.push(result.rows.item(i));
          }
          resolve(subFolders);
        },
        (_, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}
