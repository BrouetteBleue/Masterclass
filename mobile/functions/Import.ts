// Bring media from the phone into the library, and copy them back to the phone.
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {Asset, requestPermissionsAsync} from 'expo-media-library';
import {getFolderInfo} from '@/functions/Folders';
import {addToLibrary, getFreeName, toFileName} from '@/functions/Media';
import {ROOT} from '@/functions/paths';
import {audioFormats, videoFormats} from '@/utils/constants';
import {documentFormats} from '@/utils/documents';
import {getFileUri} from '@/utils/utils';

// a file chosen in a picker, already copied to the cache of the app
type PickedFile = {uri: string; name: string};

export type ImportResult = {imported: number; failed: string[]};

const knownFormats = [...audioFormats, ...videoFormats, ...documentFormats];

// "Ma vidéo.MP4" -> ["Ma vidéo", "mp4"]; the extension of the uri if the name has none
const splitName = ({uri, name}: PickedFile) => {
  const extensionOf = (text: string) =>
    /\.([a-zA-Z0-9]+)$/.exec(text)?.[1]?.toLowerCase();
  const extension = extensionOf(name) ?? extensionOf(uri) ?? '';
  const baseName = name.replace(/\.[a-zA-Z0-9]+$/, '');
  return {baseName, extension};
};

// move one picked file into the folder and record it
const importFile = async (file: PickedFile, folderId: number | null) => {
  const {baseName, extension} = splitName(file);
  if (!knownFormats.includes(extension)) {
    throw new Error(`Format non pris en charge : ${extension || 'inconnu'}`);
  }

  const directory =
    folderId === null ? ROOT : (await getFolderInfo(folderId)).path;
  const name = await getFreeName(directory, toFileName(baseName), extension);
  const fileUri = `${directory}${name}.${extension}`;

  await FileSystem.moveAsync({from: file.uri, to: fileUri});
  try {
    await addToLibrary(fileUri, name, extension, folderId);
  } catch (error) {
    await FileSystem.deleteAsync(fileUri, {idempotent: true});
    throw error;
  }
};

// import one after the other: thumbnails are heavy to make
const importFiles = async (
  files: PickedFile[],
  folderId: number | null,
): Promise<ImportResult> => {
  const result: ImportResult = {imported: 0, failed: []};
  for (const file of files) {
    try {
      await importFile(file, folderId);
      result.imported += 1;
    } catch (error) {
      console.warn("Erreur lors de l'import:", file.name, error);
      result.failed.push(file.name);
      await FileSystem.deleteAsync(file.uri, {idempotent: true}); // the cache copy
    }
  }
  return result;
};

// videos of the gallery; null if the user closed the picker
export const importFromGallery = async (
  folderId: number | null,
): Promise<ImportResult | null> => {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsMultipleSelection: true,
    selectionLimit: 0, // no limit
  });
  if (picked.canceled) {
    return null;
  }
  return importFiles(
    picked.assets.map(asset => ({
      uri: asset.uri,
      // Android's photo picker hides the real name and gives a number instead;
      // without an extension in the name, the one of the uri is used
      name:
        !asset.fileName || /^\d+(\.\w+)?$/.test(asset.fileName)
          ? 'Video'
          : asset.fileName,
    })),
    folderId,
  );
};

// sounds, videos and documents of the file manager; null if the user closed
// the picker
export const importFromFiles = async (
  folderId: number | null,
): Promise<ImportResult | null> => {
  const picked = await DocumentPicker.getDocumentAsync({
    // application/*: PDF and office files, and the files Android can't name
    type: ['audio/*', 'video/*', 'text/*', 'application/*'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (picked.canceled) {
    return null;
  }
  return importFiles(
    picked.assets.map(asset => ({uri: asset.uri, name: asset.name})),
    folderId,
  );
};

// copy a file of the library to the phone: videos to the gallery, sounds to Music
export const saveToDevice = async (file: FileType) => {
  // only asks something before Android 13, where writing needs a permission
  const {granted} = await requestPermissionsAsync(true);
  if (!granted) {
    throw new Error("L'app n'a pas le droit d'enregistrer sur le téléphone.");
  }
  await Asset.create(getFileUri(file));
};
