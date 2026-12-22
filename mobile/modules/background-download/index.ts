// Downloads and effects run by Android in the background (WorkManager), with
// their notification: they go on when the app is in the background or closed.
// null where the module does not exist (iPhone, or an app not rebuilt since).
import {NativeModule, requireOptionalNativeModule} from 'expo';

export type BackgroundDownloadState =
  | {state: 'running'} // waiting for the network, or under way
  | {state: 'done'; uri: string} // the file, left in the cache
  | {state: 'failed'; error: string | null; preparing: boolean}
  | {state: 'canceled'}
  | {state: 'unknown'}; // never started, or forgotten by Android

export type BackgroundDownloadProgress = {
  id: number;
  stage: 'uploading' | 'preparing' | 'downloading' | null;
  progress: number; // 0 to 1 while uploading or downloading
  serverId: string | null; // given once, when the server took the media
};

type Events = {
  onProgress: (event: BackgroundDownloadProgress) => void;
  onEnd: (event: BackgroundDownloadState & {id: number}) => void;
};

declare class BackgroundDownloadModule extends NativeModule<Events> {
  start(
    id: number,
    url: string,
    apiUrl: string,
    title: string,
    serverId: string | null,
  ): Promise<void>;
  // source: file:// uri of a sound or a video; settings: speed=0.85&reverb=...
  startEffect(
    id: number,
    source: string,
    settings: string,
    apiUrl: string,
    title: string,
    serverId: string | null,
  ): Promise<void>;
  // `length` seconds of a sound or a video from `startFraction` of it (0.33:
  // a third in), without re-encoding (file:// uri), for the preview of an
  // effect; null if the sound is neither AAC nor MP3
  makeExcerpt(
    source: string,
    startFraction: number,
    length: number,
  ): Promise<string | null>;
  cancel(id: number): Promise<void>;
  getState(id: number): Promise<BackgroundDownloadState>;
}

export default requireOptionalNativeModule<BackgroundDownloadModule>(
  'BackgroundDownload',
);
