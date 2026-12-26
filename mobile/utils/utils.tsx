import * as FileSystem from 'expo-file-system/legacy';
import {createVideoPlayer} from 'expo-video';
import {audioFormats, videoFormats, FocussedFileType} from '@/utils/constants';
import {isDocument} from '@/utils/documents';

// Define the type for typescript
export function isFile(item: FileType | FolderType): item is FileType {
  return (item as FileType).extension !== undefined;
}

export const isAudioFile = (extension: string) =>
  audioFormats.includes(extension.toLowerCase());

// full path of a file on the disk
export const getFileUri = (
  file: Pick<FileType, 'folder_path' | 'name' | 'extension'>,
) => `${file.folder_path}${file.name}.${file.extension}`;

// folder of a file, as displayed to the user
export const getFilePath = (fileUrl: string) => {
  const relativePath = fileUrl.replace(FileSystem.documentDirectory ?? '', '');
  const folderPath = relativePath.split('/').slice(0, -1).join('/');

  return '/' + (folderPath || 'Bibliothèque') + '/';
};

// duration of a local media in seconds, 0 if it can't be read
export const getMediaDuration = (uri: string): Promise<number> =>
  new Promise(resolve => {
    const player = createVideoPlayer(uri);

    const finish = (duration: number) => {
      clearTimeout(timeout);
      subscription.remove();
      player.release();
      // a player that does not know the duration yet gives a huge negative one
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };

    const timeout = setTimeout(() => finish(0), 10000);
    const subscription = player.addListener('statusChange', ({status}) => {
      if (status === 'readyToPlay') {
        finish(player.duration);
      } else if (status === 'error') {
        finish(0);
      }
    });
  });

export const getFileType = (extension: string) => {
  if (isAudioFile(extension)) {
    return FocussedFileType.Audio;
  } else if (videoFormats.includes(extension.toLowerCase())) {
    return FocussedFileType.Video;
  } else if (isDocument(extension)) {
    return FocussedFileType.Document;
  } else if (
    [
      'jpg',
      'jpeg',
      'png',
      'gif',
      'bmp',
      'svg',
      'webp',
      'tiff',
      'ico',
      'heic',
    ].includes(extension.toLowerCase())
  ) {
    return FocussedFileType.Image;
  } else {
    return FocussedFileType.Folder; // Par défaut, retourne "Folder"
  }
};
