import React from 'react';
import {Image, StyleProp, View, ViewStyle} from 'react-native';
import Icon from '@/components/ui/Icon';
import {colors, radius} from '@/theme';
import {isAudioFile, isFile} from '@/utils/utils';

export type ArtworkKind = 'folder' | 'audio' | 'video';

export const getArtworkKind = (item: FileType | FolderType): ArtworkKind => {
  if (!isFile(item)) {
    return 'folder';
  }
  return isAudioFile(item.extension) ? 'audio' : 'video';
};

// Placeholder of each kind when there is no thumbnail
const placeholders = {
  folder: {icon: 'folder', background: colors.surfaceRaised, color: colors.textSecondary},
  audio: {icon: 'musicNote', background: colors.audioSoft, color: colors.audio},
  video: {icon: 'movie', background: colors.accentSoft, color: colors.accent},
} as const;

interface ArtworkProps {
  kind: ArtworkKind;
  uri?: string | null;
  iconSize?: number;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}

// Thumbnail of a file, or an icon tinted with the colour of its kind
export default function Artwork({
  kind,
  uri,
  iconSize = 32,
  rounded = radius.md,
  style,
}: ArtworkProps) {
  const placeholder = placeholders[kind];

  return (
    <View
      style={[
        {
          overflow: 'hidden',
          borderRadius: rounded,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: uri ? colors.surface : placeholder.background,
        },
        style,
      ]}>
      {uri ? (
        <Image source={{uri}} resizeMode="cover" style={{width: '100%', height: '100%'}} />
      ) : (
        <Icon name={placeholder.icon} size={iconSize} color={placeholder.color} />
      )}
    </View>
  );
}
