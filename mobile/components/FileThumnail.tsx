import {Pressable, View} from 'react-native';
import React from 'react';
import {isFile, getFileType, getFileUri} from '@/utils/utils';
import {FocussedFileType} from '@/utils/constants';
import {formatDuration, formatName, formatSize} from '@/utils/format';
import AppText from '@/components/ui/AppText';
import Artwork, {getArtworkKind} from '@/components/ui/Artwork';
import Icon from '@/components/ui/Icon';
import {useGridItemWidth} from '@/hooks/useGridItemWidth';
import {colors, motion, radius, spacing} from '@/theme';

interface FileThumbnailProps {
  data: FileType | FolderType;
  onSelect: (id: number, param: string) => void;
  onLongPress: (file: FileType | FolderType, type: FocussedFileType) => void;
  onPressOut: () => void;
}

export default function FileThumbnail({
  data,
  onSelect,
  onLongPress,
  onPressOut,
}: FileThumbnailProps) {
  const itemWidth = useGridItemWidth();

  const handleClick = () => {
    if (isFile(data)) {
      onSelect(data.id, getFileUri(data));
    } else {
      // if its a folder
      onSelect(data.id, data.name);
    }
  };

  const handleLongPress = () => {
    const fileType =
      isFile(data) && data.extension
        ? getFileType(data.extension)
        : FocussedFileType.Folder; // folder by default
    onLongPress(data, fileType);
  };

  if (!data.name) {
    return null;
  }

  // a folder is a compact tile: the media are the heroes of the library
  if (!isFile(data)) {
    return (
      <Pressable
        onPress={handleClick}
        onLongPress={handleLongPress}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel={`Dossier ${data.name}`}
        style={({pressed}) => ({
          width: itemWidth,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          padding: spacing.md,
          borderRadius: radius.md,
          backgroundColor: pressed ? colors.surfaceHighlight : colors.surface,
          transform: [{scale: pressed ? motion.pressedScale : 1}],
        })}>
        <Icon name="folder" size={22} color={colors.textSecondary} />
        <AppText variant="label" numberOfLines={1} style={{flex: 1}}>
          {data.name}
        </AppText>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handleClick}
      onLongPress={handleLongPress}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={formatName(data.name)}
      style={({pressed}) => ({
        width: itemWidth,
        transform: [{scale: pressed ? motion.pressedScale : 1}],
      })}>
      <View>
        <Artwork
          kind={getArtworkKind(data)}
          uri={data.thumbnail}
          style={{width: '100%', aspectRatio: 16 / 9}}
        />
        {data.duration > 0 && (
          <View
            style={{
              position: 'absolute',
              right: spacing.sm,
              bottom: spacing.sm,
              paddingHorizontal: spacing.xs + 2,
              paddingVertical: spacing.xxs,
              borderRadius: radius.sm,
              backgroundColor: 'rgba(0, 0, 0, 0.72)',
            }}>
            <AppText
              variant="caption"
              color="white"
              style={{fontVariant: ['tabular-nums']}}>
              {formatDuration(data.duration)}
            </AppText>
          </View>
        )}
      </View>
      <AppText
        variant="label"
        numberOfLines={2}
        style={{marginTop: spacing.sm}}>
        {formatName(data.name)}
      </AppText>
      <AppText
        variant="caption"
        color="tertiary"
        style={{marginTop: spacing.xxs}}>
        {data.extension.toUpperCase()} · {formatSize(data.size)}
      </AppText>
    </Pressable>
  );
}
