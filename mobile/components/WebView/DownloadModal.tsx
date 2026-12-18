import React, {useState, useEffect} from 'react';
import {
  View,
  Pressable,
  Modal,
  Alert,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import {insertFile, fetchFiles} from '@/functions/Files';
import {getFolderInfo} from '@/functions/Folders';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import TextField from '@/components/ui/TextField';
import {colors, radius, shadows, spacing} from '@/theme';
import * as Thumb from 'expo-video-thumbnails';
import {API_URL} from '@/utils/config';
import {downloadMedia} from '@/functions/Download';
import {getMediaDuration} from '@/utils/utils';
import {ROOT, THUMBNAILS, toAbsolute} from '@/functions/paths';

// file name without accents nor special characters
const toFileName = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'media';

// path that does not exist yet: name.ext, name(1).ext, name(2).ext...
const getFreeName = async (
  directory: string,
  baseName: string,
  extension: string,
  attempt = 0,
): Promise<string> => {
  const name = attempt === 0 ? baseName : `${baseName}(${attempt})`;
  const {exists} = await FileSystem.getInfoAsync(
    `${directory}${name}.${extension}`,
  );
  return exists
    ? getFreeName(directory, baseName, extension, attempt + 1)
    : name;
};

export const DownloadModal = ({
  modalVisible,
  setModalVisible,
  directoryModalVisible,
  setDirectoryModalVisible,
  mediaInfos,
}: DLModal) => {
  const [folders, setFolders] = useState<FolderType[]>([]);
  const insets = useSafeAreaInsets();
  const [currentFolder, setCurrentFolder] = useState<FolderType | null>(null);
  const [finalTitle, setFinalTitle] = useState(mediaInfos.title);
  const [isDownloading, setIsDownloading] = useState(false);

  const loadFolders = async (folderId: number | null) => {
    const fetchedFolders = await fetchFiles(folderId, 'folders');
    setFolders(fetchedFolders);
  };

  const handleFolderClick = async (folderId: number) => {
    setCurrentFolder(await getFolderInfo(folderId));
  };

  const handleBackClick = async () => {
    const parentId = currentFolder?.parent_id ?? null;
    setCurrentFolder(parentId === null ? null : await getFolderInfo(parentId));
  };

  useEffect(() => {
    if (directoryModalVisible) {
      loadFolders(currentFolder?.id ?? null);
    }
  }, [directoryModalVisible, currentFolder]);

  const closeWebViewTransaction = () => {
    setDirectoryModalVisible(false);
    setModalVisible(false);
  };

  const getMediaTitle = async (url: string) => {
    try {
      const response = await fetch(
        `${API_URL}/getMediaInfo?url=${encodeURIComponent(url)}`,
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      return data.title;
    } catch (error) {
      console.warn('Error fetching media info:', error);
      return null;
    }
  };

  // use the title of the page until the server answers
  useEffect(() => {
    if (!modalVisible) {
      return;
    }
    const request = new AbortController();
    setFinalTitle(mediaInfos.title);
    getMediaTitle(mediaInfos.url).then(title => {
      if (title && !request.signal.aborted) {
        setFinalTitle(title);
      }
    });
    return () => request.abort();
  }, [modalVisible, mediaInfos]);

  const getThumbnail = async (fileUri: string, name: string, time: number) => {
    try {
      const {uri} = await Thumb.getThumbnailAsync(fileUri, {time});
      const path = `${toAbsolute(THUMBNAILS)}${name}_${Date.now()}.jpg`;
      await FileSystem.moveAsync({from: uri, to: path});
      return path;
    } catch (error) {
      console.warn('Erreur en générant la miniature:', error);
      return null;
    }
  };

  const handleDownload = async () => {
    const isAudio = mediaInfos.url.includes('soundcloud.com/'); // same rule as the server
    const extension = isAudio ? 'mp3' : 'mp4';
    const directory = currentFolder?.path ?? ROOT;

    // download the media to fileUri and add it to the library
    const saveMedia = async (fileUri: string, name: string) => {
      await downloadMedia(mediaInfos.url, fileUri);

      const info = await FileSystem.getInfoAsync(fileUri);
      const duration = await getMediaDuration(fileUri);
      const thumbnail = isAudio
        ? null
        : await getThumbnail(
            fileUri,
            name,
            Math.min(10000, Math.round(duration * 500)),
          );

      await insertFile({
        name,
        folder_id: currentFolder?.id ?? null,
        thumbnail,
        date: new Date().toISOString().split('T')[0],
        duration,
        size: info.exists ? info.size : 0,
        extension,
      });
    };

    setIsDownloading(true);
    try {
      const name = await getFreeName(
        directory,
        toFileName(finalTitle),
        extension,
      );
      const fileUri = `${directory}${name}.${extension}`;
      try {
        await saveMedia(fileUri, name);
      } catch (error) {
        // don't keep a partial file or the error page of the server
        await FileSystem.deleteAsync(fileUri, {idempotent: true});
        throw error;
      }
      closeWebViewTransaction();
    } catch (error) {
      console.warn('Erreur lors du téléchargement:', error);
      Alert.alert(
        'Téléchargement impossible',
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const destinationName = currentFolder ? currentFolder.name : 'Bibliothèque';

  return (
    <>
      {/* proposal shown above the navigation bar when a media starts playing */}
      {modalVisible && !directoryModalVisible && (
        <View style={styles.toast}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
            }}>
            <View style={styles.toastIcon}>
              <Icon name="download" size={22} color={colors.accent} />
            </View>
            <View style={{flex: 1}}>
              <AppText variant="bodyStrong">Média détecté</AppText>
              <AppText variant="caption" color="secondary" numberOfLines={1}>
                {finalTitle || mediaInfos.url}
              </AppText>
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              gap: spacing.sm,
            }}>
            <Button
              title="Ignorer"
              variant="ghost"
              onPress={() => {
                setModalVisible(false);
              }}
            />
            <Button
              title="Télécharger"
              icon="download"
              onPress={() => setDirectoryModalVisible(true)}
            />
          </View>
        </View>
      )}
      {directoryModalVisible && (
        <Modal
          animationType="slide"
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => setDirectoryModalVisible(false)}>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.background,
              paddingTop: insets.top,
              paddingBottom: insets.bottom + spacing.lg,
            }}>
            <View style={styles.header}>
              <IconButton
                icon="close"
                label="Fermer"
                onPress={() => setDirectoryModalVisible(false)}
              />
              <AppText variant="headline">Enregistrer le média</AppText>
            </View>

            <ScrollView
              style={{flex: 1}}
              contentContainerStyle={{padding: spacing.lg, gap: spacing.xl}}
              keyboardShouldPersistTaps="handled">
              <TextField
                label="Nom du fichier"
                value={finalTitle}
                onChangeText={setFinalTitle}
              />

              <View style={{gap: spacing.sm}}>
                <AppText variant="overline" color="tertiary">
                  Destination
                </AppText>
                <View style={styles.folderList}>
                  <View style={[styles.row, styles.separator]}>
                    {currentFolder ? (
                      <IconButton
                        icon="chevronLeft"
                        label="Dossier parent"
                        onPress={() => handleBackClick()}
                        style={{marginLeft: -spacing.sm}}
                      />
                    ) : (
                      <Icon name="library" size={22} color={colors.accent} />
                    )}
                    <AppText
                      variant="bodyStrong"
                      numberOfLines={1}
                      style={{flex: 1}}>
                      {destinationName}
                    </AppText>
                  </View>
                  {folders.length === 0 ? (
                    <AppText
                      variant="caption"
                      color="tertiary"
                      style={{padding: spacing.lg}}>
                      Aucun sous-dossier
                    </AppText>
                  ) : (
                    folders.map((item, index) => (
                      <Pressable
                        key={item.id}
                        onPress={() => handleFolderClick(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Ouvrir le dossier ${item.name}`}
                        style={({pressed}) => [
                          styles.row,
                          index < folders.length - 1 && styles.separator,
                          pressed && {backgroundColor: colors.surfaceHighlight},
                        ]}>
                        <Icon
                          name="folder"
                          size={22}
                          color={colors.textSecondary}
                        />
                        <AppText numberOfLines={1} style={{flex: 1}}>
                          {item.name}
                        </AppText>
                        <Icon
                          name="chevronRight"
                          size={20}
                          color={colors.textTertiary}
                        />
                      </Pressable>
                    ))
                  )}
                </View>
              </View>
            </ScrollView>

            <Button
              title={`Télécharger dans « ${destinationName} »`}
              icon="download"
              loading={isDownloading}
              disabled={!finalTitle.trim()}
              onPress={handleDownload}
              style={{marginHorizontal: spacing.lg}}
            />
          </View>
        </Modal>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: 64, // above the navigation bar of the browser
    zIndex: 9999,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: shadows.raised,
  },
  toastIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  folderList: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  separator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
