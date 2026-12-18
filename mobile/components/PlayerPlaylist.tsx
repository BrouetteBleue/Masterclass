// Title of the current media and list of the files, displayed under the player
import React from 'react';
import {FlatList, Pressable, StyleSheet, View} from 'react-native';
import {isAudioFile} from '@/utils/utils';
import {formatDuration, formatName} from '@/utils/format';
import AppText from '@/components/ui/AppText';
import Artwork from '@/components/ui/Artwork';
import Icon from '@/components/ui/Icon';
import {colors, radius, spacing, typography} from '@/theme';

interface PlayerPlaylistProps {
  title: string;
  folderName: string;
  files: FileType[];
  currentId: number;
  onSelect: (file: FileType) => void;
}

const PlaylistItem = ({
  file,
  isCurrent,
  onPress,
}: {
  file: FileType;
  isCurrent: boolean;
  onPress: () => void;
}) => {
  const isAudio = isAudioFile(file.extension);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{selected: isCurrent}}
      style={({pressed}) => [
        styles.item,
        isCurrent && styles.currentItem,
        pressed && styles.pressedItem,
      ]}>
      <View style={styles.thumbnail}>
        <Artwork
          kind={isAudio ? 'audio' : 'video'}
          uri={file.thumbnail}
          iconSize={24}
          rounded={radius.sm + 2}
          style={StyleSheet.absoluteFill}
        />
        {file.duration > 0 && (
          <AppText variant="caption" color="white" style={styles.duration}>
            {formatDuration(file.duration)}
          </AppText>
        )}
      </View>
      <View style={styles.itemTexts}>
        <AppText
          variant="label"
          numberOfLines={2}
          color={isCurrent ? 'accent' : 'primary'}>
          {formatName(file.name)}
        </AppText>
        <AppText
          variant="caption"
          color={isCurrent ? 'accent' : 'tertiary'}
          style={{marginTop: spacing.xxs}}>
          {isCurrent ? 'En cours' : isAudio ? 'Audio' : 'Vidéo'}
        </AppText>
      </View>
      {isCurrent && <Icon name="equalizer" size={20} color={colors.accent} />}
    </Pressable>
  );
};

export default function PlayerPlaylist({
  title,
  folderName,
  files,
  currentId,
  onSelect,
}: PlayerPlaylistProps) {
  return (
    <>
      <View style={styles.header}>
        <AppText variant="headline" numberOfLines={2}>
          {formatName(title)}
        </AppText>
        <AppText
          variant="caption"
          color="secondary"
          numberOfLines={1}
          style={{marginTop: spacing.xs}}>
          {folderName} · {files.length}{' '}
          {files.length > 1 ? 'fichiers' : 'fichier'}
        </AppText>
      </View>
      <FlatList
        data={files}
        extraData={currentId}
        renderItem={({item}) => (
          <PlaylistItem
            file={item}
            isCurrent={item.id === currentId}
            onPress={() => onSelect(item)}
          />
        )}
        keyExtractor={item => item.id.toString()}
        style={styles.list}
        contentContainerStyle={styles.listContent}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: spacing.sm,
    paddingBottom: spacing.xl,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  currentItem: {
    backgroundColor: colors.accentSoft,
  },
  pressedItem: {
    backgroundColor: colors.surfaceHighlight,
  },
  thumbnail: {
    width: 112,
    aspectRatio: 16 / 9,
  },
  duration: {
    position: 'absolute',
    right: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    fontSize: typography.caption.fontSize - 1,
    fontVariant: ['tabular-nums'],
  },
  itemTexts: {
    flex: 1,
    marginHorizontal: spacing.md,
  },
});
