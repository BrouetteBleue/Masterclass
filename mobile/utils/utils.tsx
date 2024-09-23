import TrackPlayer, {Event} from 'react-native-track-player';
import * as FileSystem from 'expo-file-system';
import {audioFormats, videoFormats, FocussedFileType} from '@/utils/constants';

// Define the type for typescript
export function isFile(item: FileType | FolderType): item is FileType {
  return (item as FileType).extension !== undefined;
}

export function isFolder(item: FileType | FolderType): item is FolderType {
  return (item as FolderType).path !== undefined;
}

export const trackPlayerService = async () => {
  TrackPlayer.addEventListener(Event.RemotePlay, async () => {
    await TrackPlayer.play();
  });

  TrackPlayer.addEventListener(Event.RemotePause, async () => {
    await TrackPlayer.pause();
  });

  TrackPlayer.addEventListener(Event.RemoteStop, async () => {
    await TrackPlayer.stop();
  });

  TrackPlayer.addEventListener(Event.RemoteSeek, async event => {
    await TrackPlayer.seekTo(event.position);
  });
};

export const getFilePath = (fileUrl: string) => {
  const asyncDirectory = FileSystem.documentDirectory;

  let relativePath = fileUrl.replace(asyncDirectory || '', '');

  const pathSegments = relativePath.split('/');
  pathSegments.pop();
  let folderPath = pathSegments.join('/');
  folderPath = folderPath ? folderPath : 'Archive locale';

  return '/' + folderPath + '/';
};

export const getFileType = (extension: string) => {
  if (audioFormats.includes(extension.toLowerCase())) {
    return FocussedFileType.Audio;
  } else if (videoFormats.includes(extension.toLowerCase())) {
    return FocussedFileType.Video;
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
