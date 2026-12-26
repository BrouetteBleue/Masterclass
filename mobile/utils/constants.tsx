export const audioFormats = ['mp3', 'ogg', 'wav', 'flac', 'm4a', 'aac', 'wma'];
export const videoFormats = [
  'mp4',
  'mkv',
  'avi',
  'mov',
  'flv',
  'webm',
  'wmv',
  'm4v',
];

export enum FocussedFileType {
  Audio = 'audio',
  Image = 'image',
  Video = 'video',
  Document = 'document',
  Folder = 'folder',
}

export const fileFormats = [
  // Audio formats
  {extension: 'mp3', type: FocussedFileType.Audio},
  {extension: 'ogg', type: FocussedFileType.Audio},
  {extension: 'wav', type: FocussedFileType.Audio},
  {extension: 'flac', type: FocussedFileType.Audio},
  {extension: 'm4a', type: FocussedFileType.Audio},
  {extension: 'aac', type: FocussedFileType.Audio},
  {extension: 'wma', type: FocussedFileType.Audio},
  // Additional audio formats
  {extension: 'aiff', type: FocussedFileType.Audio},
  {extension: 'alac', type: FocussedFileType.Audio},
  {extension: 'pcm', type: FocussedFileType.Audio},

  // Video formats
  {extension: 'mp4', type: FocussedFileType.Video},
  {extension: 'mkv', type: FocussedFileType.Video},
  {extension: 'avi', type: FocussedFileType.Video},
  {extension: 'mov', type: FocussedFileType.Video},
  {extension: 'flv', type: FocussedFileType.Video},
  {extension: 'webm', type: FocussedFileType.Video},
  {extension: 'wmv', type: FocussedFileType.Video},
  {extension: 'm4v', type: FocussedFileType.Video},
  // Additional video formats
  {extension: 'mpeg', type: FocussedFileType.Video},
  {extension: '3gp', type: FocussedFileType.Video},
  {extension: 'ogv', type: FocussedFileType.Video},
  {extension: 'vob', type: FocussedFileType.Video},

  // Image formats
  {extension: 'jpg', type: FocussedFileType.Image},
  {extension: 'jpeg', type: FocussedFileType.Image},
  {extension: 'png', type: FocussedFileType.Image},
  {extension: 'gif', type: FocussedFileType.Image},
  {extension: 'bmp', type: FocussedFileType.Image},
  {extension: 'svg', type: FocussedFileType.Image},
  {extension: 'webp', type: FocussedFileType.Image},
  {extension: 'tiff', type: FocussedFileType.Image},
  {extension: 'ico', type: FocussedFileType.Image},
  {extension: 'heic', type: FocussedFileType.Image},

  // Folder type (useful if you want to handle directories separately)
  {extension: 'folder', type: FocussedFileType.Folder},
];

export enum FileExplorerOptions {
  None = 'None',
  Rename = 'Rename',
  Delete = 'Delete',
  Share = 'Share',
  Download = 'Download',
  Move = 'Move',
  Effects = 'Effects',
  Copy = 'Copy',
  Details = 'Details',
}
