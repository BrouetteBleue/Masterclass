import SQLite from 'react-native-sqlite-storage';

export const db = SQLite.openDatabase(
  {
    name: 'files.db',
    location: 'default',
  },
  () => console.log('Database opened'),
  error => console.log('Error opening database', error),
);

export function createDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    db.transaction(
      tx => {
        // create folders table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS folders (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT,
              date DATE,
              path TEXT,
              parent_id INTEGER,
              FOREIGN KEY (parent_id) REFERENCES folders(id)
            )`,
          [],
          () => {},
          (tx, err) => {
            reject(err);
            return false;
          },
        );

        // create files table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS files (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT,
              file_path TEXT,
              folder_id INTEGER,
              thumbnail TEXT,
              date DATE,
              duration TEXT,
              size TEXT,
              extension TEXT,
              FOREIGN KEY (folder_id) REFERENCES folders(id)
            )`,
          [],
          () => {},
          (tx, err) => {
            reject(err);
            return false;
          },
        );

        // create files table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS windows (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT,
              url TEXT,
              preview TEXT,
              date DATE
            )`,
          [],
          () => {},
          (tx, err) => {
            reject(err);
            return false;
          },
        );

        // if everything ok
        resolve();
      },
      err => {
        reject(err);
      },
    );
  });
}
