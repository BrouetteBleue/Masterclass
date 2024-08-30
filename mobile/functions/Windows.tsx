import {db} from '@/functions/Main';

export function insertWindow(name: string, url: string, preview: string) {
  return new Promise<void>((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'INSERT INTO windows (name, url, preview, date) VALUES (?, ?, ?, ?)',
        [name, url, preview, new Date().toISOString()],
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

export function getWindows(): Promise<Window[]> {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        'SELECT * FROM windows',
        [],
        (_, result) => {
          const windowsArray = [];
          for (let i = 0; i < result.rows.length; i++) {
            windowsArray.push(result.rows.item(i));
          }
          resolve(windowsArray);
        },
        (_, error) => {
          reject(error);
          return false;
        },
      );
    });
  });
}
