// Every download asked in the browser and every effect asked in the library:
// those in progress, then the history
import React, {useEffect, useRef, useState} from 'react';
import {
  Alert,
  Animated,
  Easing,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import AppText from '@/components/ui/AppText';
import Artwork from '@/components/ui/Artwork';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import EmptyState from '@/components/ui/EmptyState';
import IconButton from '@/components/ui/IconButton';
import {
  cancelDownload,
  clearFinishedDownloads,
  Download,
  isActive,
  refreshDownloads,
  removeDownload,
  retryDownload,
  useDownloads,
} from '@/functions/DownloadQueue';
import {fetchFiles, getFile} from '@/functions/Files';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {colors, radius, spacing} from '@/theme';
import {formatDate, formatName} from '@/utils/format';
import {getFileUri, isAudioFile} from '@/utils/utils';

// what the second line of a download says
const describe = (download: Download) => {
  const destination = `« ${download.folder_name ?? 'Bibliothèque'} »`;
  switch (download.status) {
    case 'uploading':
      return `Envoi du son · ${Math.round(download.progress * 100)} %`;
    case 'preparing':
      return download.kind === 'effect'
        ? 'Effet en cours sur le serveur…'
        : 'Préparation sur le serveur…';
    case 'downloading':
      return `Téléchargement · ${Math.round(download.progress * 100)} %`;
    case 'done':
      return download.file_id === null
        ? 'Fichier supprimé de la bibliothèque'
        : `Dans ${destination} · ${formatDate(download.date)}`;
    case 'canceled':
      return 'Annulé';
    case 'error':
      return (
        download.error ??
        (download.kind === 'effect'
          ? "Échec de l'effet"
          : 'Échec du téléchargement')
      );
  }
};

const ProgressBar = ({progress}: {progress: number}) => (
  <View style={styles.track}>
    <View style={[styles.bar, {width: `${Math.round(progress * 100)}%`}]} />
  </View>
);

// the server gives no progress while it prepares: a segment going back and forth
const WaitingBar = () => {
  const position = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(position, {
        toValue: 1,
        duration: 1200,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [position]);

  return (
    <View style={styles.track}>
      <Animated.View
        style={[
          styles.bar,
          {
            position: 'absolute',
            width: '30%',
            left: position.interpolate({
              inputRange: [0, 1],
              outputRange: ['-30%', '100%'],
            }),
          },
        ]}
      />
    </View>
  );
};

type RowProps = {
  download: Download;
  onOpen: (download: Download) => void;
};

const DownloadRow = ({download, onOpen}: RowProps) => {
  const {status} = download;
  const canOpen = status === 'done' && download.file_id !== null;
  const showError = (action: Promise<void>, title: string) =>
    action.catch(error =>
      Alert.alert(title, error instanceof Error ? error.message : undefined),
    );

  return (
    <Pressable
      disabled={!canOpen}
      onPress={() => onOpen(download)}
      style={({pressed}) => [styles.row, pressed && styles.pressed]}>
      <Artwork
        kind={isAudioFile(download.extension) ? 'audio' : 'video'}
        uri={download.thumbnail}
        iconSize={24}
        style={styles.artwork}
      />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {formatName(download.title)}
        </AppText>
        <AppText
          variant="caption"
          color={status === 'error' ? 'danger' : 'secondary'}
          numberOfLines={2}>
          {describe(download)}
        </AppText>
        {status === 'preparing' && <WaitingBar />}
        {(status === 'uploading' || status === 'downloading') && (
          <ProgressBar progress={download.progress} />
        )}
      </View>
      {isActive(download) ? (
        <IconButton
          icon="close"
          label="Annuler"
          size={22}
          onPress={() =>
            showError(cancelDownload(download.id), 'Annulation impossible')
          }
        />
      ) : (
        <View style={styles.actions}>
          {(status === 'error' || status === 'canceled') && (
            <IconButton
              icon="refresh"
              label="Réessayer"
              size={22}
              color={colors.accent}
              onPress={() => retryDownload(download.id)}
            />
          )}
          <IconButton
            icon="close"
            label="Retirer de la liste"
            size={22}
            color={colors.textTertiary}
            onPress={() =>
              showError(removeDownload(download.id), 'Suppression impossible')
            }
          />
        </View>
      )}
    </Pressable>
  );
};

// in the header: forget the finished downloads, after a confirmation
export const ClearDownloadsButton = () => {
  const hasFinished = useDownloads().some(download => !isActive(download));
  const [isAsking, setIsAsking] = useState(false);

  const clear = async () => {
    setIsAsking(false);
    await clearFinishedDownloads().catch(error =>
      Alert.alert(
        'Suppression impossible',
        error instanceof Error ? error.message : undefined,
      ),
    );
  };

  if (!hasFinished) {
    return null;
  }
  return (
    <>
      <Button
        title="Vider"
        variant="ghost"
        onPress={() => setIsAsking(true)}
        style={{marginRight: spacing.sm}}
      />
      <Dialog
        visible={isAsking}
        title="Vider la liste ?"
        onClose={() => setIsAsking(false)}
        actions={
          <>
            <Button
              title="Annuler"
              variant="ghost"
              onPress={() => setIsAsking(false)}
            />
            <Button title="Vider" onPress={clear} />
          </>
        }>
        <AppText variant="body" color="secondary">
          Les téléchargements en cours restent dans la liste, et les fichiers
          restent dans ta Bibliothèque.
        </AppText>
      </Dialog>
    </>
  );
};

export default function DownloadsScreen() {
  const navigation = useNavigation();
  const downloads = useDownloads();
  const {setCurrentUrl, setData} = useCurrentUrl();

  // folders may have been renamed and files deleted since the last visit
  useEffect(
    () =>
      navigation.addListener('focus', () => {
        refreshDownloads().catch(error => console.warn(error));
      }),
    [navigation],
  );

  // play the file, with the other files of its folder as the playlist
  const open = async (download: Download) => {
    try {
      const file = await getFile(download.file_id ?? -1);
      setData(await fetchFiles(file.folder_id, 'files'));
      setCurrentUrl(getFileUri(file), file.id, isAudioFile(file.extension));
    } catch (error) {
      Alert.alert(
        'Lecture impossible',
        error instanceof Error ? error.message : undefined,
      );
    }
  };

  return (
    <View style={{flex: 1, backgroundColor: colors.background}}>
      <FlatList
        data={downloads}
        keyExtractor={download => String(download.id)}
        renderItem={({item}) => <DownloadRow download={item} onOpen={open} />}
        contentContainerStyle={
          downloads.length === 0 ? {flex: 1, justifyContent: 'center'} : null
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <EmptyState
            icon="download"
            title="Aucun téléchargement"
            message="Les médias que tu télécharges depuis l'Explorer, et les effets que tu appliques à tes morceaux, apparaîtront ici."
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
  },
  pressed: {backgroundColor: colors.surface},
  artwork: {width: 88, height: 50, borderRadius: radius.sm},
  text: {flex: 1, gap: spacing.xs},
  actions: {flexDirection: 'row'},
  track: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  bar: {height: '100%', backgroundColor: colors.accent},
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg + 88 + spacing.md,
    backgroundColor: colors.border,
  },
});
