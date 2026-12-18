import * as FileSystem from 'expo-file-system/legacy';

// The absolute path of the document directory can change between two versions of
// the app on iOS, so the database only stores paths relative to it.
export const ROOT = FileSystem.documentDirectory ?? '';
export const THUMBNAILS = 'thumbnails/';
export const PREVIEWS = 'previews/'; // screenshots of the browser tabs

export const toAbsolute = (relativePath: string) => ROOT + relativePath;

export const toRelative = (absolutePath: string) =>
  absolutePath.startsWith(ROOT)
    ? absolutePath.slice(ROOT.length)
    : absolutePath;
