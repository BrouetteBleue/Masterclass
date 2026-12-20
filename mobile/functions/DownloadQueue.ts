// Downloads asked in the browser. They run here and not in a screen, so
// leaving the browser or changing tab does not stop them. Each download is a
// row of the database, kept as a history; screens follow the list with
// useDownloads().
import * as FileSystem from 'expo-file-system/legacy';
import {SQLiteBindValue} from 'expo-sqlite';
import {useSyncExternalStore} from 'react';
import {PermissionsAndroid, Platform} from 'react-native';
import {EventRegister} from 'react-native-event-listeners';
import {db} from '@/functions/Main';
import {
  preparedFileUrl,
  requestPreparation,
  ServerError,
  waitUntilPrepared,
  fetchMediaTitle,
} from '@/functions/Download';
import {getFolderInfo} from '@/functions/Folders';
import {addToLibrary, getFreeName, toFileName} from '@/functions/Media';
import {ROOT, toAbsolute} from '@/functions/paths';
import {API_URL} from '@/utils/config';
import BackgroundDownload, {
  BackgroundDownloadState,
} from '@/modules/background-download';

export type DownloadStatus =
  | 'preparing' // the server fetches the media
  | 'downloading' // the app receives the file
  | 'done'
  | 'error'
  | 'canceled';

type DownloadRow = {
  id: number;
  url: string;
  title: string;
  extension: string;
  folder_id: number | null; // null: root of the library
  status: DownloadStatus;
  server_id: string | null;
  file_id: number | null; // null once done: the file was deleted
  error: string | null;
  date: string;
};

export type Download = DownloadRow & {
  folder_name: string | null;
  thumbnail: string | null;
  progress: number; // 0 to 1 while downloading, not saved
};

export type NewDownload = {
  url: string;
  title: string;
  extension: string;
  folderId: number | null;
  // title of the page only: the queue asks the server for the real one
  isTitleTemporary?: boolean;
};

export const isActive = ({status}: Pick<Download, 'status'>) =>
  status === 'preparing' || status === 'downloading';

// --- the list, newest first, and who follows it

const store = {list: [] as Download[]};
const listeners = new Set<() => void>();

const setList = (list: Download[]) => {
  store.list = list;
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useDownloads = () =>
  useSyncExternalStore(subscribe, () => store.list);

// a number, so that its screens are drawn again only when it changes
export const useActiveDownloadCount = () =>
  useSyncExternalStore(subscribe, () => store.list.filter(isActive).length);

const find = (id: number) => store.list.find(download => download.id === id);

const patch = (id: number, changes: Partial<Download>) =>
  setList(
    store.list.map(download =>
      download.id === id ? {...download, ...changes} : download,
    ),
  );

// change a download in the list and in the database
const save = async (id: number, changes: Partial<Omit<DownloadRow, 'id'>>) => {
  patch(id, changes);
  const columns = Object.keys(changes);
  await db.runAsync(
    `UPDATE downloads SET ${columns.map(column => `${column} = ?`).join(', ')} WHERE id = ?`,
    [...(Object.values(changes) as SQLiteBindValue[]), id],
  );
};

// read the list again: the folder or the file of a download may have changed
export async function refreshDownloads(): Promise<void> {
  const rows = await db.getAllAsync<Omit<Download, 'progress'>>(
    `SELECT downloads.*, folders.name AS folder_name, files.thumbnail
     FROM downloads
     LEFT JOIN folders ON folders.id = downloads.folder_id
     LEFT JOIN files ON files.id = downloads.file_id
     ORDER BY downloads.id DESC`,
  );
  setList(
    rows.map(row => ({
      ...row,
      thumbnail: row.thumbnail && toAbsolute(row.thumbnail),
      progress: find(row.id)?.progress ?? 0,
    })),
  );
}

// --- running a download

type Job = {
  canceled: boolean;
  task: FileSystem.DownloadResumable | null; // download made by the app
  stop: (() => void) | null; // download made by Android
};
const jobs = new Map<number, Job>();

// the bar is drawn again at most every PROGRESS_INTERVAL, for one percent more
const PROGRESS_INTERVAL = 250;
const lastProgressDraw = new Map<number, number>();

const drawProgress = (id: number, progress: number) => {
  const now = Date.now();
  const enough = progress - (find(id)?.progress ?? 0) >= 0.01;
  if (enough && now - (lastProgressDraw.get(id) ?? 0) >= PROGRESS_INTERVAL) {
    lastProgressDraw.set(id, now);
    patch(id, {progress});
  }
};

const PARTIAL_DIRECTORY = `${FileSystem.cacheDirectory}downloads/`;
const partialUri = (id: number) => `${PARTIAL_DIRECTORY}${id}`;

// id of the media on the server, once it is prepared
const prepare = async (download: Download, job: Job): Promise<string> => {
  if (download.server_id) {
    try {
      await waitUntilPrepared(download.server_id, () => job.canceled);
      return download.server_id;
    } catch (error) {
      // 404: the server forgot this media (restarted or expired), ask again
      if (!(error instanceof ServerError && error.status === 404)) {
        throw error;
      }
    }
  }
  const serverId = await requestPreparation(download.url);
  await save(download.id, {server_id: serverId});
  await waitUntilPrepared(serverId, () => job.canceled);
  return serverId;
};

// move the file into its folder, which may have been moved or deleted since
const addToFolder = async (download: Download, uri: string) => {
  const folder =
    download.folder_id === null
      ? null
      : await getFolderInfo(download.folder_id).catch(() => null);
  const directory = folder?.path ?? ROOT;
  const name = await getFreeName(
    directory,
    toFileName(download.title),
    download.extension,
  );
  const fileUri = `${directory}${name}.${download.extension}`;
  await FileSystem.moveAsync({from: uri, to: fileUri});
  return addToLibrary(fileUri, name, download.extension, folder?.id ?? null);
};

// what a run gives: the file received, or why not
type Outcome =
  {uri: string} | {canceled: true} | {error: string; preparing: boolean};

const describeError = (error: unknown) =>
  error instanceof Error ? error.message : 'Erreur inconnue';

// in the app: stops when the app is in the background (iPhone for now, or an
// app not rebuilt since the background downloads)
const runInApp = async (download: Download, job: Job): Promise<Outcome> => {
  const {id} = download;
  const stage = {preparing: true};
  try {
    const serverId = await prepare(download, job);
    if (job.canceled) {
      return {canceled: true};
    }
    stage.preparing = false;
    patch(id, {progress: 0});
    await save(id, {status: 'downloading'});
    await FileSystem.makeDirectoryAsync(PARTIAL_DIRECTORY, {
      intermediates: true,
    });
    job.task = FileSystem.createDownloadResumable(
      preparedFileUrl(serverId),
      partialUri(id),
      {},
      ({totalBytesWritten, totalBytesExpectedToWrite}) => {
        if (totalBytesExpectedToWrite <= 0) {
          return;
        }
        drawProgress(id, totalBytesWritten / totalBytesExpectedToWrite);
      },
    );
    const result = await job.task.downloadAsync();
    if (job.canceled || !result) {
      return {canceled: true};
    }
    if (result.status !== 200) {
      throw new ServerError(result.status);
    }
    return {uri: result.uri};
  } catch (error) {
    await FileSystem.deleteAsync(partialUri(id), {idempotent: true});
    return job.canceled
      ? {canceled: true}
      : {error: describeError(error), preparing: stage.preparing};
  }
};

// by Android, with a notification: goes on in the background and after the
// app is closed. The module tells its progress and its end to everyone; each
// run waits for the end of its own download.
const backgroundEnds = new Map<
  number,
  (state: BackgroundDownloadState) => void
>();

BackgroundDownload?.addListener(
  'onProgress',
  ({id, stage, progress, serverId}) => {
    const download = find(id);
    if (!download || !jobs.has(id)) {
      return;
    }
    if (serverId && serverId !== download.server_id) {
      save(id, {server_id: serverId}).catch(() => {});
    }
    if (stage === 'downloading') {
      if (download.status !== 'downloading') {
        patch(id, {progress: 0});
        save(id, {status: 'downloading'}).catch(() => {});
      }
      drawProgress(id, progress);
    }
  },
);

BackgroundDownload?.addListener('onEnd', ({id, ...state}) =>
  backgroundEnds.get(id)?.(state as BackgroundDownloadState),
);

const runInBackground = async (
  module: NonNullable<typeof BackgroundDownload>,
  download: Download,
  job: Job,
  isResuming: boolean,
): Promise<Outcome> => {
  const {id} = download;
  const end = new Promise<BackgroundDownloadState>(resolve =>
    backgroundEnds.set(id, resolve),
  );
  job.stop = () => backgroundEnds.get(id)?.({state: 'canceled'});
  try {
    // the app was closed: the download may have gone on, or even ended
    const before: BackgroundDownloadState = isResuming
      ? await module.getState(id)
      : {state: 'unknown'};
    const state =
      before.state === 'done' || before.state === 'failed'
        ? before
        : await (async () => {
            if (before.state !== 'running') {
              await module.start(
                id,
                download.url,
                API_URL,
                download.title,
                download.server_id,
              );
            }
            return end;
          })();
    switch (state.state) {
      case 'done':
        return {uri: state.uri};
      case 'failed':
        return {
          error: state.error ?? 'Erreur inconnue',
          preparing: state.preparing,
        };
      default:
        return {canceled: true};
    }
  } catch (error) {
    return {error: describeError(error), preparing: true};
  } finally {
    backgroundEnds.delete(id);
  }
};

const run = async (id: number, isResuming = false) => {
  const download = find(id);
  if (!download || jobs.has(id)) {
    return;
  }
  const job: Job = {canceled: false, task: null, stop: null};
  jobs.set(id, job);

  try {
    await save(id, {status: 'preparing', error: null});
    const outcome = BackgroundDownload
      ? await runInBackground(BackgroundDownload, download, job, isResuming)
      : await runInApp(download, job);

    if ('canceled' in outcome) {
      // canceled by Android and not by the user: say so all the same
      if (!job.canceled) {
        await save(id, {status: 'canceled', error: null});
      }
      return;
    }
    if ('error' in outcome) {
      console.warn('Erreur lors du téléchargement:', outcome.error);
      await save(id, {
        status: 'error',
        error: outcome.error,
        // a failure on the server side will fail again with the same id
        ...(outcome.preparing && {server_id: null}),
      });
      return;
    }

    try {
      const fileId = await addToFolder(find(id) ?? download, outcome.uri);
      await save(id, {status: 'done', file_id: fileId});
    } catch (error) {
      await FileSystem.deleteAsync(outcome.uri, {idempotent: true});
      await save(id, {status: 'error', error: describeError(error)});
      return;
    }
    await refreshDownloads(); // thumbnail of the new file
    EventRegister.emit('refreshHome');
  } finally {
    jobs.delete(id);
    lastProgressDraw.delete(id);
  }
};

// --- what the screens can do

// Android 13 and later: the notification of the downloads needs the user's
// agreement, asked at the first download of each launch until given (Android
// stops asking after two refusals). Downloads go on without it, unseen.
const notifications = {asked: false};

const askForNotifications = () => {
  if (
    notifications.asked ||
    !BackgroundDownload ||
    Platform.OS !== 'android' ||
    Number(Platform.Version) < 33
  ) {
    return;
  }
  notifications.asked = true;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  PermissionsAndroid.check(permission)
    .then(granted =>
      granted ? undefined : PermissionsAndroid.request(permission),
    )
    .catch(() => {});
};

export async function startDownload({
  url,
  title,
  extension,
  folderId,
  isTitleTemporary = false,
}: NewDownload): Promise<void> {
  const date = new Date().toISOString();
  const {lastInsertRowId: id} = await db.runAsync(
    `INSERT INTO downloads (url, title, extension, folder_id, status, date)
     VALUES (?, ?, ?, ?, 'preparing', ?)`,
    [url, title, extension, folderId, date],
  );
  const folder =
    folderId === null ? null : await getFolderInfo(folderId).catch(() => null);
  setList([
    {
      id,
      url,
      title,
      extension,
      folder_id: folderId,
      status: 'preparing',
      server_id: null,
      file_id: null,
      error: null,
      date,
      folder_name: folder?.name ?? null,
      thumbnail: null,
      progress: 0,
    },
    ...store.list,
  ]);
  run(id);
  askForNotifications();
  // the file is named at the end of the transfer: the real title is usually
  // known by then
  if (isTitleTemporary) {
    fetchMediaTitle(url).then(realTitle => {
      if (realTitle && find(id)?.status !== 'done') {
        save(id, {title: realTitle}).catch(() => {});
      }
    });
  }
}

export async function cancelDownload(id: number): Promise<void> {
  const job = jobs.get(id);
  if (job) {
    job.canceled = true;
    await job.task?.cancelAsync();
    job.stop?.();
  }
  await BackgroundDownload?.cancel(id);
  await FileSystem.deleteAsync(partialUri(id), {idempotent: true});
  await save(id, {status: 'canceled', error: null});
}

export const retryDownload = (id: number) => run(id);

// forget a finished download; its file stays in the library
export async function removeDownload(id: number): Promise<void> {
  if (jobs.has(id)) {
    return;
  }
  await db.runAsync('DELETE FROM downloads WHERE id = ?', [id]);
  setList(store.list.filter(download => download.id !== id));
}

// forget every finished download, keep those in progress
export async function clearFinishedDownloads(): Promise<void> {
  await db.runAsync(
    "DELETE FROM downloads WHERE status NOT IN ('preparing', 'downloading')",
  );
  setList(store.list.filter(isActive));
}

// folder of the last download, offered for the next one (null: root)
export async function getLastDestination(): Promise<number | null> {
  const row = await db.getFirstAsync<{folder_id: number | null}>(
    'SELECT folder_id FROM downloads ORDER BY id DESC LIMIT 1',
  );
  return row?.folder_id ?? null;
}

// at launch: read the history and take up the downloads stopped when the
// app was closed (the server keeps a prepared file for an hour)
export async function initDownloads(): Promise<void> {
  await refreshDownloads();
  store.list.filter(isActive).forEach(download => run(download.id, true));
}
