import React, {useState, useEffect} from 'react';
import {View, Modal, Alert, ScrollView, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import FolderBrowser from '@/components/FolderBrowser';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import TextField from '@/components/ui/TextField';
import {colors, radius, shadows, spacing} from '@/theme';
import {cleanPageTitle, fetchMediaTitle} from '@/functions/Download';
import {getLastDestination, startDownload} from '@/functions/DownloadQueue';
import {getFolderInfo} from '@/functions/Folders';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {useMiniPlayerSpace} from '@/hooks/usePanResponder';

export const DownloadModal = ({
  modalVisible,
  setModalVisible,
  directoryModalVisible,
  setDirectoryModalVisible,
  mediaInfos,
}: DLModal) => {
  const insets = useSafeAreaInsets();
  const [currentFolder, setCurrentFolder] = useState<FolderType | null>(null);
  // the name typed by the user, else the real title from the server, else
  // the title of the page until the server answers
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [serverTitle, setServerTitle] = useState<string | null>(null);
  const finalTitle =
    typedTitle ?? serverTitle ?? cleanPageTitle(mediaInfos.title);
  const isTitleTemporary = typedTitle === null && serverTitle === null;
  const isAudio = mediaInfos.url.includes('soundcloud.com/'); // same rule as the server
  // a reduced player floats at the bottom right: the proposal stays above it
  const {currentUrl, id} = useCurrentUrl();
  const miniPlayerSpace = useMiniPlayerSpace();
  const toastBottom =
    currentUrl && id
      ? Math.max(TOAST_BOTTOM, miniPlayerSpace + spacing.sm)
      : TOAST_BOTTOM;

  const closeWebViewTransaction = () => {
    setDirectoryModalVisible(false);
    setModalVisible(false);
  };

  // a new media: forget the previous names and ask the server for its title
  useEffect(() => {
    if (!modalVisible) {
      return;
    }
    const request = new AbortController();
    setTypedTitle(null);
    setServerTitle(null);
    fetchMediaTitle(mediaInfos.url, request.signal).then(title => {
      if (!request.signal.aborted) {
        setServerTitle(title);
      }
    });
    return () => request.abort();
  }, [modalVisible, mediaInfos]);

  // the download goes on in the queue: the window can close at once
  const handleDownload = () => {
    startDownload({
      url: mediaInfos.url,
      title: finalTitle.trim() || (isAudio ? 'Son' : 'Vidéo'),
      extension: isAudio ? 'mp3' : 'mp4',
      folderId: currentFolder?.id ?? null,
      // the server has not answered yet: the queue will ask it again
      isTitleTemporary,
    }).catch(error => {
      console.warn('Erreur lors du téléchargement:', error);
      Alert.alert(
        'Téléchargement impossible',
        error instanceof Error ? error.message : undefined,
      );
    });
    closeWebViewTransaction();
  };

  // offer the folder of the last download
  useEffect(() => {
    if (!directoryModalVisible) {
      return;
    }
    const request = {canceled: false};
    getLastDestination()
      .then(folderId => (folderId === null ? null : getFolderInfo(folderId)))
      .then(folder => {
        if (!request.canceled) {
          setCurrentFolder(folder);
        }
      })
      .catch(() => {}); // deleted since: stay at the root
    return () => {
      request.canceled = true;
    };
  }, [directoryModalVisible]);

  const destinationName = currentFolder ? currentFolder.name : 'Bibliothèque';

  return (
    <>
      {/* proposal shown above the navigation bar when a media starts playing */}
      {modalVisible && !directoryModalVisible && (
        <View style={[styles.toast, {bottom: toastBottom}]}>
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
                onChangeText={setTypedTitle}
                placeholder={
                  isTitleTemporary ? 'Recherche du titre…' : undefined
                }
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
              disabled={typedTitle !== null && !typedTitle.trim()}
              onPress={handleDownload}
              style={{marginHorizontal: spacing.lg}}
            />
          </View>
        </Modal>
      )}
    </>
  );
};

const TOAST_BOTTOM = 64; // above the navigation bar of the browser

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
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
