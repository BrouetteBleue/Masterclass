import React, {useState, ComponentRef, RefObject} from 'react';
import {BlurView} from 'expo-blur';
import {
  Alert,
  Platform,
  View,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import {useFocussedFile} from '@/hooks/useFocussedFile';
import {
  openWithOtherApp,
  refreshFileInfo,
  shareFile,
} from '@/functions/Documents';
import {deleteFile, updateFile} from '@/functions/Files';
import {deleteFolder, renameFolder} from '@/functions/Folders';
import {saveToDevice} from '@/functions/Import';
import {moveItem} from '@/functions/Move';
import MoveDialog from '@/components/MoveDialog';
import EffectsDialog from '@/components/EffectsDialog';
import {startEffect} from '@/functions/DownloadQueue';
import {EffectSettings} from '@/functions/Effects';
import {FocussedFileType, FileExplorerOptions} from '@/utils/constants';
import {EventRegister} from 'react-native-event-listeners';
import {isDocument} from '@/utils/documents';
import {isAudioFile, isFile} from '@/utils/utils';
import {formatDate, formatName, formatSize} from '@/utils/format';
import AppText from '@/components/ui/AppText';
import Artwork, {getArtworkKind} from '@/components/ui/Artwork';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import {MenuGroup, MenuItem} from '@/components/ui/Menu';
import TextField from '@/components/ui/TextField';
import {spacing} from '@/theme';

interface FocussedFileProps {
  file: FileType | FolderType;
  type: FocussedFileType;
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
}

interface RenameModalProps {
  file: FileType | FolderType;
  onRename: (newName: string) => void;
  onCancel: () => void;
}

const RenameModal = ({file, onRename, onCancel}: RenameModalProps) => {
  const [newName, setNewName] = useState(file.name);
  const canRename = newName.trim() !== '' && newName !== file.name;

  return (
    <Dialog
      visible
      title="Renommer"
      onClose={onCancel}
      actions={
        <>
          <Button title="Annuler" variant="ghost" onPress={onCancel} />
          <Button
            title="Renommer"
            onPress={() => onRename(newName.trim())}
            disabled={!canRename}
          />
        </>
      }>
      <TextField
        value={newName}
        onChangeText={setNewName}
        autoFocus
        selectTextOnFocus
        returnKeyType="done"
        onSubmitEditing={() => canRename && onRename(newName.trim())}
      />
    </Dialog>
  );
};

export const FocussedFile = ({file, type, blurTarget}: FocussedFileProps) => {
  const {width: windowWidth} = useWindowDimensions();
  const isFolder = type === FocussedFileType.Folder;
  const details = isFile(file)
    ? `${file.extension.toUpperCase()} · ${formatSize(file.size)} · ${formatDate(file.date)}`
    : `Dossier · ${formatDate(file.date)}`;
  const [selectedOption, setSelectedOption] = useState<FileExplorerOptions>(
    FileExplorerOptions.None,
  );
  const {setFocussedFile} = useFocussedFile();

  const renderDeleteModal = () => {
    return (
      <Dialog
        visible
        title={`Supprimer « ${formatName(file.name)} » ?`}
        message={
          isFolder
            ? 'Le dossier sera supprimé de ta bibliothèque. Cette action est définitive.'
            : 'Le fichier sera supprimé de ton téléphone. Cette action est définitive.'
        }
        onClose={handleCancel}
        actions={
          <>
            <Button title="Annuler" variant="ghost" onPress={handleCancel} />
            <Button
              title="Supprimer"
              variant="danger"
              icon="delete"
              onPress={handleDelete}
            />
          </>
        }
      />
    );
  };

  // run an action on the file, refresh the list, and tell the user if it failed
  const runAction = async (action: () => Promise<void>, errorTitle: string) => {
    try {
      await action();
      EventRegister.emit('refreshHome');
    } catch (error) {
      console.log(errorTitle, error);
      Alert.alert(
        errorTitle,
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setFocussedFile(null, null);
    }
  };

  const handleDelete = () =>
    runAction(
      () =>
        type === FocussedFileType.Folder
          ? deleteFolder(file.id)
          : deleteFile(file.id),
      'Suppression impossible',
    );

  const handleRename = (newName: string) =>
    runAction(
      () =>
        isFile(file)
          ? updateFile(file, {...file, name: newName})
          : renameFolder(file.id, newName),
      'Renommage impossible',
    );

  const handleMove = (targetId: number | null) =>
    runAction(() => moveItem(file, targetId), 'Déplacement impossible');

  // the effect runs in the downloads list; the result arrives next to the file
  const handleEffect = (settings: EffectSettings) => {
    if (!isFile(file)) {
      return;
    }
    setFocussedFile(null, null);
    startEffect(file, settings).catch(error =>
      Alert.alert(
        'Effet impossible',
        error instanceof Error ? error.message : undefined,
      ),
    );
  };

  // videos go to the gallery, sounds to the Music folder of the phone
  const isAudio = isFile(file) && isAudioFile(file.extension);
  const isDoc = isFile(file) && isDocument(file.extension);

  // documents: edited or shared through the other apps of the phone
  const handleOtherApp = async (action: (file: FileType) => Promise<void>) => {
    if (!isFile(file)) {
      return;
    }
    setFocussedFile(null, null);
    try {
      await action(file);
      if (action === openWithOtherApp) {
        await refreshFileInfo(file); // saved by the other app
        EventRegister.emit('refreshHome');
      }
    } catch (error) {
      Alert.alert(
        'Action impossible',
        error instanceof Error ? error.message : undefined,
      );
    }
  };
  const handleSaveToDevice = async () => {
    if (!isFile(file)) {
      return;
    }
    setFocussedFile(null, null);
    try {
      await saveToDevice(file);
      Alert.alert(
        isAudio ? 'Enregistré dans Musique' : 'Enregistré dans la galerie',
        `« ${formatName(file.name)} » est maintenant sur ton téléphone.`,
      );
    } catch (error) {
      console.log('Enregistrement impossible', error);
      Alert.alert(
        'Enregistrement impossible',
        error instanceof Error ? error.message : undefined,
      );
    }
  };

  const renderMenuModal = () => {
    const previewWidth = Math.min(windowWidth * 0.72, 320);
    return (
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Fermer le menu"
        onPress={() => {
          setFocussedFile(null, null);
        }}>
        <BlurView
          style={StyleSheet.absoluteFill}
          tint="dark"
          intensity={60}
          blurTarget={blurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
        />
        <View
          style={{
            width: previewWidth,
            alignSelf: 'center',
            marginTop: '25%',
            gap: spacing.lg,
          }}>
          {isFolder ? null : (
            <Artwork
              kind={getArtworkKind(file)}
              uri={isFile(file) ? file.thumbnail : null}
              iconSize={48}
              style={{width: '100%', aspectRatio: 16 / 9}}
            />
          )}
          <View style={{gap: spacing.xs}}>
            <AppText variant="headline" numberOfLines={2}>
              {formatName(file.name)}
            </AppText>
            <AppText variant="caption" color="secondary">
              {details}
            </AppText>
          </View>
          <MenuGroup>
            <MenuItem
              label="Renommer"
              icon="edit"
              onPress={() => setSelectedOption(FileExplorerOptions.Rename)}
            />
            <MenuItem
              label="Déplacer"
              icon="folderMove"
              onPress={() => setSelectedOption(FileExplorerOptions.Move)}
            />
            {isFile(file) && !isDoc && (
              <MenuItem
                label="Effets"
                icon="equalizer"
                onPress={() => setSelectedOption(FileExplorerOptions.Effects)}
              />
            )}
            {isFile(file) && !isDoc && (
              <MenuItem
                label={
                  isAudio
                    ? 'Enregistrer dans Musique'
                    : 'Enregistrer dans la galerie'
                }
                icon="download"
                onPress={handleSaveToDevice}
              />
            )}
            {isDoc && (
              <MenuItem
                label={
                  Platform.OS === 'android'
                    ? 'Modifier avec une autre app'
                    : 'Ouvrir avec une autre app'
                }
                icon="openInNew"
                onPress={() => handleOtherApp(openWithOtherApp)}
              />
            )}
            {isFile(file) && (
              <MenuItem
                label="Partager"
                icon="share"
                onPress={() => handleOtherApp(shareFile)}
              />
            )}
            <MenuItem
              label="Supprimer"
              icon="delete"
              destructive
              isLast
              onPress={() => setSelectedOption(FileExplorerOptions.Delete)}
            />
          </MenuGroup>
        </View>
      </Pressable>
    );
  };

  const handleCancel = () => {
    setSelectedOption(FileExplorerOptions.None);
  };

  switch (selectedOption) {
    case FileExplorerOptions.Rename:
      return (
        <RenameModal
          file={file}
          onRename={handleRename}
          onCancel={handleCancel}
        />
      );
    case FileExplorerOptions.Delete:
      return renderDeleteModal();
    case FileExplorerOptions.Move:
      return (
        <MoveDialog item={file} onMove={handleMove} onClose={handleCancel} />
      );
    case FileExplorerOptions.Effects:
      return isFile(file) ? (
        <EffectsDialog
          file={file}
          onStart={handleEffect}
          onClose={handleCancel}
        />
      ) : null;
    default:
      return renderMenuModal();
  }
};
