import React, {useState, useEffect} from 'react';
import {View, Modal, Alert, ScrollView, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import FolderBrowser from '@/components/FolderBrowser';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import TextField from '@/components/ui/TextField';
import {colors, radius, shadows, spacing} from '@/theme';
import {API_URL} from '@/utils/config';
import {downloadMedia} from '@/functions/Download';
import {ROOT} from '@/functions/paths';
import {addToLibrary, getFreeName, toFileName} from '@/functions/Media';

export const DownloadModal = ({
  modalVisible,
  setModalVisible,
  directoryModalVisible,
  setDirectoryModalVisible,
  mediaInfos,
}: DLModal) => {
  const insets = useSafeAreaInsets();
  const [currentFolder, setCurrentFolder] = useState<FolderType | null>(null);
  const [finalTitle, setFinalTitle] = useState(mediaInfos.title);
  const [isDownloading, setIsDownloading] = useState(false);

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

  const handleDownload = async () => {
    const isAudio = mediaInfos.url.includes('soundcloud.com/'); // same rule as the server
    const extension = isAudio ? 'mp3' : 'mp4';
    const directory = currentFolder?.path ?? ROOT;

    // download the media to fileUri and add it to the library
    const saveMedia = async (fileUri: string, name: string) => {
      await downloadMedia(mediaInfos.url, fileUri);
      await addToLibrary(fileUri, name, extension, currentFolder?.id ?? null);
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
                <FolderBrowser
                  folder={currentFolder}
                  onChange={setCurrentFolder}
                />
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
});
