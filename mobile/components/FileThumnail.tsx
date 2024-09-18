import {StyleSheet, Text, View, Pressable, Image, Dimensions} from 'react-native';
import React, {useState, useEffect} from 'react';
import PlayBtn from '../assets/PlayBtn';
import {getFolderInfo} from '@/functions/Folders';
import {getThumbnail} from '@/functions/Files';
import {isFile} from '@/utils/utils';
import {useFocussedFile} from '@/hooks/useFocussedFile';

interface FileThumbnailProps {
  data: FileType | FolderType;
  onSelect: (id: number, param: string) => void;
  onLongPress: (id: number) => void;
  onPressOut: () => void;
}

export default function FileThumbnail({
  data,
  onSelect,
  onLongPress,
  onPressOut,
}: FileThumbnailProps) {
  // console.log('alaide ???' + data.file_path);
  const [thumbnail, setThumbnail] = useState<{uri: string} | null>(null);
  const windowHeight = Dimensions.get('window').height;
  const windowWidth = Dimensions.get('window').width;
  const [isLongPressed, setIsLongPressed] = useState(false);
  const {setFocussedFileId} = useFocussedFile();

  const loadThumbnail = async (id: number) => {
    try {
      const thumb = await getThumbnail(id);
      thumb
        ? setThumbnail({uri: thumb})
        : setThumbnail(require('@/assets/music.png'));
    } catch (error) {
      setThumbnail(require('@/assets/music.png'));
      console.error('Erreur en récupérant la miniature:', error);
    }
  };

  const handleClick = () => {
    if (isFile(data)) {
      let path: string;
      path = data.file_path;
      onSelect(data.id, path);
    } else {
      // if its a folder
      onSelect(data.id, data.name);
    }
  };

  const handleLongPress = () => {
    onLongPress(data.id);
    setIsLongPressed(true);
  };

  const handlePressOut = () => {
    setIsLongPressed(false);
    onPressOut();
  };

  useEffect(() => {
    if ('extension' in data) {
      // C'est un fichier, on peut utiliser l'extension
      switch (data.extension) {
        case 'mp4':
        case '.mp4':
          loadThumbnail(data.id);
          break;
        case 'mp3':
          setThumbnail(require('@/assets/music.png'));
          break;
        default:
          setThumbnail(null); // Pas de miniature spécifique
          break;
      }
    } else {
      // C'est un dossier, on définit une miniature de dossier par défaut
      setThumbnail(require('@/assets/folder.png'));
    }
  }, []);

  // formatter la taille du fichier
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
            position: isLongPressed ? 'absolute' : 'relative',
            width: '30%',
            alignItems: 'center',
            justifyContent: 'center',
            marginVertical: 5,
            marginHorizontal: '1.5%',
            borderRadius: 10,
            flexShrink: 0,
            zIndex: 9999,
          },
        ]}
        children={({pressed}) => (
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
                  {data.name.substring(0, 25)}
                  {data.extension}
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
        )}></Pressable>
    </>
  );
}
