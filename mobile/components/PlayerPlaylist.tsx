// Title of the current media and list of the files, displayed under the player
import React from 'react';
import {FlatList, Image, Pressable, StyleSheet, Text, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {isAudioFile} from '@/utils/utils';

const ACCENT = '#2F7CF6';

interface PlayerPlaylistProps {
  title: string;
  folderName: string;
  files: FileType[];
  currentId: number;
  onSelect: (file: FileType) => void;
}

const formatDuration = (duration: number): string => {
  const total = Math.round(duration);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
};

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
        <Image
          source={
            file.thumbnail
              ? {uri: file.thumbnail}
              : require('@/assets/music.png')
          }
          resizeMode={file.thumbnail ? 'cover' : 'contain'}
          style={styles.image}
        />
        {file.duration > 0 && (
          <Text style={styles.duration}>{formatDuration(file.duration)}</Text>
        )}
      </View>
      <View style={styles.itemTexts}>
        <Text
          numberOfLines={2}
          style={[styles.itemName, isCurrent && styles.currentText]}>
          {file.name}
        </Text>
        <Text style={[styles.itemInfo, isCurrent && styles.currentText]}>
          {isCurrent ? 'En cours' : isAudio ? 'Audio' : 'Vidéo'}
        </Text>
      </View>
      {isCurrent && (
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path fill={ACCENT} d="M5 10h3v10H5zM10.5 4h3v16h-3zM16 13h3v7h-3z" />
        </Svg>
      )}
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
        <Text numberOfLines={2} style={styles.title}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {folderName} · {files.length}{' '}
          {files.length > 1 ? 'fichiers' : 'fichier'}
        </Text>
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
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#DADDE3',
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: '#15181E',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: '#646B78',
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 8,
    paddingBottom: 24,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 12,
  },
  currentItem: {
    backgroundColor: '#EAF2FF',
  },
  pressedItem: {
    backgroundColor: '#E6E9EE',
  },
  thumbnail: {
    width: 104,
    aspectRatio: 16 / 9,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#DFF1ED', // background of music.png
  },
  image: {
    width: '100%',
    height: '100%',
  },
  duration: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    paddingHorizontal: 4,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    color: 'white',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  itemTexts: {
    flex: 1,
    marginHorizontal: 12,
  },
  itemName: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
    color: '#15181E',
  },
  itemInfo: {
    marginTop: 2,
    fontSize: 13,
    color: '#646B78',
  },
  currentText: {
    color: '#1D63D1',
  },
});
