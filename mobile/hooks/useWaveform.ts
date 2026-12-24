// The waveform of a file, for the cut of an effect: read by Android (a few
// seconds for a long video), then kept in the cache folder.
import {useEffect, useState} from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import BackgroundDownload from '@/modules/background-download';
import {getFileUri} from '@/utils/utils';

export type Waveform = {
  duration: number; // seconds
  levels: number[]; // loudness along the sound, 0 to 1
};

const POINTS = 120;
const DIRECTORY = `${FileSystem.cacheDirectory}waveforms/`;
const known = new Map<string, Promise<Waveform | null>>();

// saved by file and size: a file replaced by another gets its own
const savedPath = (file: FileType) =>
  `${DIRECTORY}${file.id}-${file.size}.json`;

const readSaved = (file: FileType): Promise<Waveform | null> =>
  FileSystem.readAsStringAsync(savedPath(file))
    .then(text => JSON.parse(text) as Waveform)
    .then(waveform =>
      waveform.duration > 0 && Array.isArray(waveform.levels) ? waveform : null,
    )
    .catch(() => null);

const save = (file: FileType, waveform: Waveform) =>
  FileSystem.makeDirectoryAsync(DIRECTORY, {intermediates: true})
    .then(() =>
      FileSystem.writeAsStringAsync(savedPath(file), JSON.stringify(waveform)),
    )
    .catch(() => {});

const readFromSound = (file: FileType) =>
  (
    BackgroundDownload?.readWaveform(getFileUri(file), POINTS) ??
    Promise.resolve(null)
  )
    .catch(() => null)
    .then(waveform => {
      if (waveform && waveform.duration > 0) {
        save(file, waveform);
      }
      return waveform;
    });

const readWaveform = (file: FileType) => {
  const uri = getFileUri(file);
  const cached = known.get(uri);
  if (cached) {
    return cached;
  }
  const read = readSaved(file)
    .then(saved => saved ?? readFromSound(file))
    .then(waveform => {
      if (waveform && waveform.duration > 0) {
        return waveform;
      }
      known.delete(uri); // tried again next time
      // without one, a flat line over the duration known to the library
      return file.duration > 0
        ? {duration: file.duration, levels: Array(POINTS).fill(0.5)}
        : null;
    });
  known.set(uri, read);
  return read;
};

// null while it is read, and when the file has no sound to read
export function useWaveform(file: FileType) {
  const [state, setState] = useState<{
    waveform: Waveform | null;
    isLoading: boolean;
  }>({waveform: null, isLoading: true});

  useEffect(() => {
    const current = {isActive: true};
    setState({waveform: null, isLoading: true});
    readWaveform(file).then(waveform => {
      if (current.isActive) {
        setState({waveform, isLoading: false});
      }
    });
    return () => {
      current.isActive = false;
    };
  }, [file]);

  return state;
}
