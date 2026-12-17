import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Image,
  Dimensions,
} from 'react-native';
import React from 'react';
import PlayBtn from '../assets/PlayBtn';
import {isFile, getFileType, getFileUri} from '@/utils/utils';
import {FocussedFileType} from '@/utils/constants';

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
  const getThumbnail = () => {
    if (!isFile(data)) {
      return require('@/assets/folder.png');
    }
    return data.thumbnail
      ? {uri: data.thumbnail}
      : require('@/assets/music.png');
  };
  const thumbnail = getThumbnail();

  const handleClick = () => {
    if (isFile(data)) {
      onSelect(data.id, getFileUri(data));
    } else {
      // if its a folder
      onSelect(data.id, data.name);
    }
  };

  const handleLongPress = () => {
    let fileType = FocussedFileType.Folder; // folder by default
    if (isFile(data) && data.extension) {
      fileType = getFileType(data.extension);
    }
    onLongPress(data, fileType);
  };

  const handlePressOut = () => {
    onPressOut();
  };

  function formatSize(bytes: number, decimals = 2): string {
    if (bytes === 0) {
      return '0 Bytes';
    }

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  if (!data.name) {
    return null;
  }

  return (
    <>
      <Pressable
        onPress={handleClick}
        onLongPress={handleLongPress}
        onPressOut={handlePressOut}
        style={({pressed}) => [
          {
            position: 'relative',
            width: '30%',
            alignItems: 'center',
            justifyContent: 'center',
            marginVertical: 5,
            marginHorizontal: '1.5%',
            borderRadius: 10,
            flexShrink: 0,
            zIndex: 9999,
          },
        ]}>
        {({pressed}) => (
          <View
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              margin: 5,
              borderRadius: 10,
            }}>
            {thumbnail && (
              <>
                <View
                  style={{
                    width: '100%',
                    aspectRatio: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Image
                    source={thumbnail}
                    style={{
                      width: pressed ? '110%' : '100%',
                      height: pressed ? '110%' : '100%',
                      resizeMode: 'contain',
                    }}
                  />
                </View>

                {isFile(data) && (
                  <View
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: [{translateX: -15}, {translateY: -50}],
                    }}>
                    <PlayBtn name="play" />
                  </View>
                )}
              </>
            )}

            {isFile(data) ? (
              <>
                <Text style={{textAlign: 'center'}}>
                  {data.name.substring(0, 25)}.{data.extension}
                </Text>
                <Text>{data.date}</Text>
                <Text>{formatSize(data.size)}</Text>
              </>
            ) : (
              <>
                <Text style={{textAlign: 'center'}}>
                  {data.name.substring(0, 25)}
                </Text>
                <Text>{data.date}</Text>
              </>
            )}
          </View>
        )}
      </Pressable>
    </>
  );
}
