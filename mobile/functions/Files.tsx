import {db} from '@/functions/Main';

export function fetchFiles(
  folderId: number | null,
  type: 'all' | 'folders' | 'files' = 'all',
): Promise<(FileType | FolderType)[]> {
  return new Promise((resolve, reject) => {
    let filesQuery = '';
    let foldersQuery = '';
    let queryParams: number[] = [];

    if (folderId === null) {
      filesQuery = 'SELECT * FROM files WHERE folder_id IS NULL';
      foldersQuery = 'SELECT * FROM folders WHERE parent_id IS NULL';
    } else {
      filesQuery = 'SELECT * FROM files WHERE folder_id = ?';
      foldersQuery = 'SELECT * FROM folders WHERE parent_id = ?';
      queryParams = [folderId];
    }

    db.transaction(tx => {
      if (type === 'all' || type === 'folders') {
        // _ = non used param, foldersResult = result of the query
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
              tx.executeSql(
                filesQuery,
                queryParams,
                (_, filesResult) => {
                  const filesArray: FileType[] = [];
                  for (let i = 0; i < filesResult.rows.length; i++) {
                    filesArray.push(filesResult.rows.item(i) as FileType);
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
            const filesArray: FileType[] = [];
            for (let i = 0; i < filesResult.rows.length; i++) {
              filesArray.push(filesResult.rows.item(i) as FileType);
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
        'SELECT * FROM files',
        [],
        (_, result) => {
          const filesArray = [];
          for (let i = 0; i < result.rows.length; i++) {
            filesArray.push(result.rows.item(i));
          }
          console.log('RESULTAT : ' + result.rows.item(7).file_name);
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
        'INSERT INTO files (name, file_name, folder_id, thumbnail, date, duration, size, extension) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          data.name,
          data.file_name,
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
export function updateFile(data: FileType): Promise<void> {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'UPDATE files SET name = ?, file_name = ?, folder_id = ?, thumbnail = ?, date = ?, duration = ?, size = ?, extension = ? WHERE id = ?',
        [
          data.name,
          data.file_name,
          data.folder_id,
          data.thumbnail,
          data.date,
          data.duration,
          data.size,
          data.extension,
          data.id,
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
        'SELECT * FROM files WHERE id = ?',
        [id],
        (_, result) => {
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
