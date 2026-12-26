// Documents of the library (text, PDF, office files): what each format is
// and how the app shows it.
import {audioFormats, videoFormats} from '@/utils/constants';

// text: read and edited in the app. pdf: pages drawn by the phone.
// document, sheet, slides: converted to a page on the phone (read only:
// edited in another app)
export type DocumentKind = 'text' | 'pdf' | 'document' | 'sheet' | 'slides';

const formats: Record<string, {kind: DocumentKind; mime: string}> = {
  txt: {kind: 'text', mime: 'text/plain'},
  md: {kind: 'text', mime: 'text/markdown'},
  markdown: {kind: 'text', mime: 'text/markdown'},
  csv: {kind: 'text', mime: 'text/csv'},
  tsv: {kind: 'text', mime: 'text/tab-separated-values'},
  json: {kind: 'text', mime: 'application/json'},
  log: {kind: 'text', mime: 'text/plain'},
  xml: {kind: 'text', mime: 'text/xml'},
  html: {kind: 'text', mime: 'text/html'},
  htm: {kind: 'text', mime: 'text/html'},
  yaml: {kind: 'text', mime: 'text/yaml'},
  yml: {kind: 'text', mime: 'text/yaml'},
  ini: {kind: 'text', mime: 'text/plain'},
  srt: {kind: 'text', mime: 'application/x-subrip'},
  vtt: {kind: 'text', mime: 'text/vtt'},

  pdf: {kind: 'pdf', mime: 'application/pdf'},

  odt: {kind: 'document', mime: 'application/vnd.oasis.opendocument.text'},
  docx: {
    kind: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  doc: {kind: 'document', mime: 'application/msword'},
  rtf: {kind: 'document', mime: 'application/rtf'},

  ods: {kind: 'sheet', mime: 'application/vnd.oasis.opendocument.spreadsheet'},
  xlsx: {
    kind: 'sheet',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  xls: {kind: 'sheet', mime: 'application/vnd.ms-excel'},

  odp: {
    kind: 'slides',
    mime: 'application/vnd.oasis.opendocument.presentation',
  },
  pptx: {
    kind: 'slides',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
  ppt: {kind: 'slides', mime: 'application/vnd.ms-powerpoint'},
};

// formats kept but not shown in the app: opened in another app
const notPreviewed = ['doc', 'ppt'];

export const documentFormats = Object.keys(formats);

export const getDocumentKind = (extension: string): DocumentKind | null =>
  formats[extension.toLowerCase()]?.kind ?? null;

export const isDocument = (extension: string) =>
  getDocumentKind(extension) !== null;

// sounds and videos: played by the player
export const isMediaFile = (extension: string) => {
  const lower = extension.toLowerCase();
  return audioFormats.includes(lower) || videoFormats.includes(lower);
};

export const getMimeType = (extension: string) =>
  formats[extension.toLowerCase()]?.mime ?? 'application/octet-stream';

export const canPreview = (extension: string) =>
  isDocument(extension) && !notPreviewed.includes(extension.toLowerCase());

// a longer text is shown, but too heavy to edit in a text field
export const TEXT_EDIT_LIMIT = 512 * 1024;
// a bigger office file or PDF is too heavy to convert on the phone
export const PREVIEW_LIMIT = 40 * 1024 * 1024;
