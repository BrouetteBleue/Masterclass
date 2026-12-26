// What the settings show and do: the space taken, the cache of the app, the
// server.
import * as FileSystem from 'expo-file-system/legacy';
import {clearVideoCacheAsync} from 'expo-video';
import {db} from '@/functions/Main';
import {getApiUrl} from '@/utils/config';

export type StorageInfo = {
  files: number;
  librarySize: number; // bytes
  freeSpace: number; // bytes left on the phone
  cacheSize: number; // bytes the app can free
};

// Folders of the cache the app can empty at any time: copies of picked
// files, previews and waveforms, images and pages kept by the libraries.
// Not "downloads" nor "effects": they hold the downloads in progress. The
// video cache is emptied by its library only (not while a video is open).
const VIDEO_CACHE = 'ExpoVideoCache';
const CACHE_FOLDERS = [
  'waveforms',
  'previews',
  'image_cache',
  'http-cache',
  'DocumentPicker',
  'ImagePicker',
  'VideoThumbnails',
];

const cacheFolder = (name: string) => `${FileSystem.cacheDirectory}${name}/`;

// a folder: the sum of its files
const sizeOf = async (uri: string) => {
  const info = await FileSystem.getInfoAsync(uri).catch(() => null);
  return info?.exists ? info.size : 0;
};

export async function getStorageInfo(): Promise<StorageInfo> {
  const [library, freeSpace, cacheSizes] = await Promise.all([
    db.getFirstAsync<{files: number; size: number | null}>(
      'SELECT COUNT(*) AS files, SUM(size) AS size FROM files',
    ),
    FileSystem.getFreeDiskStorageAsync().catch(() => 0),
    Promise.all(
      [...CACHE_FOLDERS, VIDEO_CACHE].map(name => sizeOf(cacheFolder(name))),
    ),
  ]);
  return {
    files: library?.files ?? 0,
    librarySize: library?.size ?? 0,
    freeSpace,
    cacheSize: cacheSizes.reduce((total, size) => total + size, 0),
  };
}

export async function clearAppCache(): Promise<void> {
  await clearVideoCacheAsync().catch(() => {}); // refused while a video is open
  await Promise.all(
    CACHE_FOLDERS.map(name =>
      FileSystem.deleteAsync(cacheFolder(name), {idempotent: true}).catch(
        () => {},
      ),
    ),
  );
}

// true if the server answers within a few seconds
export async function isServerReachable(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${getApiUrl()}/`, {
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
