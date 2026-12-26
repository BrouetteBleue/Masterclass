import {FocussedFileType} from '@/utils/constants';
import {getFileType, getFileUri, isAudioFile} from '@/utils/utils';

jest.mock('expo-video', () => ({createVideoPlayer: jest.fn()}));

test('getFileUri keeps the extension of the file', () => {
  expect(
    getFileUri({
      folder_path: 'file:///docs/Musique/',
      name: 'titre(1)',
      extension: 'mp3',
    }),
  ).toBe('file:///docs/Musique/titre(1).mp3');
});

test('file types are detected from the extension', () => {
  expect(isAudioFile('MP3')).toBe(true);
  expect(isAudioFile('mp4')).toBe(false);
  expect(getFileType('mp4')).toBe(FocussedFileType.Video);
  expect(getFileType('png')).toBe(FocussedFileType.Image);
  expect(getFileType('pdf')).toBe(FocussedFileType.Document);
});
