import {Text, View, Pressable, Image} from 'react-native';
import React, {useState, useEffect} from 'react';
import * as FileSystem from 'expo-file-system';
import PlayBtn from '../assets/PlayBtn';
import {getFolderInfo} from '@/functions/Folders';
import {getThumbnail} from '@/functions/Files';
import {isFile} from '@/utils/utils';

interface FileThumbnailProps {
  data: FileType | FolderType;
  onSelect: (param: string | {id: number; name: string}) => void;
}

export default function FileThumbnail({data, onSelect}: FileThumbnailProps) {
  // console.log('alaide ???' + data.file_name);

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

  const [thumbnail, setThumbnail] = useState<{uri: string} | null>(null);
  const handleClick = () => {
    if (isFile(data)) {
      let path: string;
      if (data.folder_id) {
        getFolderInfo(data.folder_id).then(data2 => {
          path = data2.path + data.file_name;
          onSelect(path);
        });
      } else {
        path = FileSystem.documentDirectory + data.file_name;
        onSelect(path);
      }
    } else {
      // if its a folder
      onSelect({id: data.id, name: data.name});
    }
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
    <Pressable onPress={handleClick} style={{width: '33%'}}>
      <View
        style={{
          height: 120,
          position: 'relative',
          alignItems: 'center',
          marginBottom: 50,
        }}>
        {thumbnail && (
          <>
            <Image source={thumbnail} style={{width: 100, height: 70}} />
            {isFile(data) && (
              <View
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: [{translateX: -15}, {translateY: -35}],
                }}>
                <PlayBtn name="play" />
              </View>
            )}
          </>
        )}

        {isFile(data) ? (
          <>
            <Text>
              {data.name.substring(0, 25)}
              {data.extension}
            </Text>
            <Text>{data.date}</Text>
            <Text>{formatSize(data.size)}</Text>
          </>
        ) : (
          <>
            <Text>{data.name.substring(0, 25)}</Text>
            <Text>{data.date}</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}
