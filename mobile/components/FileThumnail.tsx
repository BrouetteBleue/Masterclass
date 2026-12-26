import {GestureResponderEvent, Pressable, View} from 'react-native';
import React from 'react';
import {isDocument} from '@/utils/documents';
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
  // point: where the finger is on the screen, to drag the item from there
  onLongPress: (
    file: FileType | FolderType,
    type: FocussedFileType,
    point: {x: number; y: number},
  ) => void;
  onPressOut: () => void;
  isDropTarget?: boolean; // a folder under a dragged item
}

export default function FileThumbnail({
  data,
  onSelect,
  onLongPress,
  onPressOut,
  isDropTarget = false,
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

  const handleLongPress = (event: GestureResponderEvent) => {
    const fileType =
      isFile(data) && data.extension
        ? getFileType(data.extension)
        : FocussedFileType.Folder; // folder by default
    const {pageX, pageY} = event.nativeEvent;
    onLongPress(data, fileType, {x: pageX, y: pageY});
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
          padding: spacing.md - 2, // the border takes the 2 dp left
          borderRadius: radius.md,
          borderWidth: 2,
          borderColor: isDropTarget ? colors.accent : 'transparent',
          backgroundColor: isDropTarget
            ? colors.accentSoft
            : pressed
              ? colors.surfaceHighlight
              : colors.surface,
          transform: [
            {scale: isDropTarget ? 1.06 : pressed ? motion.pressedScale : 1},
          ],
        })}>
        <Icon
          name="folder"
          size={22}
          color={isDropTarget ? colors.accent : colors.textSecondary}
        />
        <AppText variant="label" numberOfLines={1} style={{flex: 1}}>
          {data.name}
        </AppText>
      </Pressable>
    );
  }

  // length of a media, format of a document
  const badge =
    data.duration > 0
      ? formatDuration(data.duration)
      : isDocument(data.extension)
        ? data.extension.toUpperCase()
        : null;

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
        {badge && (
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
              {badge}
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
