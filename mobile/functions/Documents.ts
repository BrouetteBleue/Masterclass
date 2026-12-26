// Documents of the library: read, save, thumbnail, and hand them to the
// other apps of the phone (to edit or share them).
import {File} from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import {Platform} from 'react-native';
import {convertToHtml, documentPage} from '@/functions/DocumentConvert';
import {updateFile} from '@/functions/Files';
import {THUMBNAILS, toAbsolute} from '@/functions/paths';
import Documents from '@/modules/documents';
import {getMimeType, PREVIEW_LIMIT, TEXT_EDIT_LIMIT} from '@/utils/documents';
import {formatSize} from '@/utils/format';
import {decodeText, encodeText, TextFormat} from '@/utils/textFile';
import {getFileUri} from '@/utils/utils';

// ---------- text files ----------

export type TextContent = {
  text: string; // lines end with \n
  format: TextFormat;
  editable: boolean; // false: too long for a text field
};

export const readTextFile = async (file: FileType): Promise<TextContent> => {
  const bytes = await new File(getFileUri(file)).bytes();
  return {...decodeText(bytes), editable: bytes.length <= TEXT_EDIT_LIMIT};
};

// write the text, and the new size in the library
export const saveTextFile = async (
  file: FileType,
  text: string,
  format: TextFormat,
): Promise<FileType> => {
  const bytes = encodeText(text, format);
  await new File(getFileUri(file)).write(bytes);
  const updated = {...file, size: bytes.length};
  await updateFile(file, updated);
  return updated;
};

// ---------- office files ----------

// the web page of an office file, made on the phone
export const loadDocumentPage = async (file: FileType) => {
  if (file.size > PREVIEW_LIMIT) {
    throw new Error(
      `Ce fichier est trop lourd pour être affiché ici (${formatSize(file.size)}).`,
    );
  }
  const bytes = await new File(getFileUri(file)).bytes();
  return documentPage(await convertToHtml(file.extension, bytes));
};

// ---------- PDF ----------

// first page of a PDF, saved with the other thumbnails; null if it can't be drawn
export const makePdfThumbnail = async (fileUri: string, name: string) => {
  if (!Documents) {
    return null;
  }
  try {
    const path = `${toAbsolute(THUMBNAILS)}${name}_${Date.now()}.jpg`;
    await Documents.pdfThumbnail(fileUri, path, 640);
    return path;
  } catch (error) {
    console.warn('Miniature du PDF impossible', error);
    return null;
  }
};

// ---------- changes made by another app ----------

// size and date of the file: they change when another app saves it
export const fileStamp = async (file: FileType) => {
  const info = await FileSystem.getInfoAsync(getFileUri(file));
  return info.exists ? `${info.size}-${info.modificationTime}` : '';
};

// the file changed on the disk: new size, new thumbnail for a PDF
export const refreshFileInfo = async (file: FileType): Promise<FileType> => {
  const uri = getFileUri(file);
  const info = await FileSystem.getInfoAsync(uri);
  const size = info.exists ? info.size : file.size;
  const isPdf = file.extension.toLowerCase() === 'pdf';
  if (isPdf) {
    await Documents?.closePdf(); // the renderer kept the old file open
  }
  const thumbnail = isPdf
    ? await makePdfThumbnail(uri, file.name)
    : file.thumbnail;
  const updated = {...file, size, thumbnail};
  await updateFile(file, updated);
  if (isPdf && file.thumbnail && file.thumbnail !== thumbnail) {
    await FileSystem.deleteAsync(file.thumbnail, {idempotent: true});
  }
  return updated;
};

const GRANT_READ = 1; // Intent.FLAG_GRANT_READ_URI_PERMISSION
const GRANT_WRITE = 2; // Intent.FLAG_GRANT_WRITE_URI_PERMISSION

// Android: the other app writes straight into the file of the library.
// iOS: the other app receives a copy.
export const openWithOtherApp = async (file: FileType) => {
  const uri = getFileUri(file);
  const type = getMimeType(file.extension);
  if (Platform.OS !== 'android') {
    await Sharing.shareAsync(uri, {mimeType: type});
    return;
  }
  const data = await FileSystem.getContentUriAsync(uri);
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.EDIT', {
      data,
      type,
      flags: GRANT_READ | GRANT_WRITE,
    });
  } catch {
    // no app edits this format: one may still open it
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data,
        type,
        flags: GRANT_READ,
      });
    } catch {
      throw new Error(
        'Aucune app de ton téléphone ne sait ouvrir ce fichier. Installe par exemple Collabora Office, LibreOffice Viewer, Word, Google Docs ou un lecteur PDF.',
      );
    }
  }
};

export const shareFile = (file: FileType) =>
  Sharing.shareAsync(getFileUri(file), {
    mimeType: getMimeType(file.extension),
  });
