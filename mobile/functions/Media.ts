// Add a file to the library: the same steps for a download and an import.
import * as FileSystem from 'expo-file-system/legacy';
import * as Thumb from 'expo-video-thumbnails';
import {makePdfThumbnail} from '@/functions/Documents';
import {insertFile} from '@/functions/Files';
import {THUMBNAILS, toAbsolute} from '@/functions/paths';
import {isDocument} from '@/utils/documents';
import {getMediaDuration, isAudioFile} from '@/utils/utils';

// file name without accents nor special characters
export const toFileName = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'media';

// path that does not exist yet: name.ext, name(1).ext, name(2).ext...
export const getFreeName = async (
  directory: string,
  baseName: string,
  extension: string,
  attempt = 0,
): Promise<string> => {
  const name = attempt === 0 ? baseName : `${baseName}(${attempt})`;
  const {exists} = await FileSystem.getInfoAsync(
    `${directory}${name}.${extension}`,
  );
  return exists
    ? getFreeName(directory, baseName, extension, attempt + 1)
    : name;
};

// picture of the video at `time` ms, saved with the other thumbnails
const makeThumbnail = async (fileUri: string, name: string, time: number) => {
  try {
    const {uri} = await Thumb.getThumbnailAsync(fileUri, {time});
    const path = `${toAbsolute(THUMBNAILS)}${name}_${Date.now()}.jpg`;
    await FileSystem.moveAsync({from: uri, to: path});
    return path;
  } catch (error) {
    console.warn('Erreur en générant la miniature:', error);
    return null;
  }
};

// record a file already in its folder: size, duration and thumbnail;
// returns its id in the library
export const addToLibrary = async (
  fileUri: string,
  name: string,
  extension: string,
  folderId: number | null,
) => {
  const info = await FileSystem.getInfoAsync(fileUri);
  if (isDocument(extension)) {
    return insertFile({
      name,
      folder_id: folderId,
      thumbnail:
        extension.toLowerCase() === 'pdf'
          ? await makePdfThumbnail(fileUri, name)
          : null,
      date: new Date().toISOString().split('T')[0],
      duration: 0,
      size: info.exists ? info.size : 0,
      extension,
    });
  }
  const duration = await getMediaDuration(fileUri);
  const thumbnail = isAudioFile(extension)
    ? null
    : await makeThumbnail(
        fileUri,
        name,
        Math.min(10000, Math.round(duration * 500)), // middle, 10 s at most
      );

  return insertFile({
    name,
    folder_id: folderId,
    thumbnail,
    date: new Date().toISOString().split('T')[0],
    duration,
    size: info.exists ? info.size : 0,
    extension,
  });
};
