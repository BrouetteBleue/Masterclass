import TrackPlayer, {Event} from 'react-native-track-player';
import * as FileSystem from 'expo-file-system';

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
