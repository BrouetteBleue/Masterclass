import React, {useState, useEffect} from 'react';
import {
  Text,
  View,
  Pressable,
  TextInput,
  Button,
  Modal,
  Dimensions,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import {insertFile, fetchFiles} from '@/functions/Files';
import {getFolderInfo} from '@/functions/Folders';
import FileThumbnail from '@/components/FileThumnail';
import PlayerBtn from '@/components/Buttons/PlayerBtn';
import * as Thumb from 'expo-video-thumbnails';
import {API_URL} from '@/utils/config';
import {downloadMedia} from '@/functions/Download';
import {getMediaDuration} from '@/utils/utils';
import {ROOT, THUMBNAILS, toAbsolute} from '@/functions/paths';

// file name without accents nor special characters
const toFileName = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'media';

// path that does not exist yet: name.ext, name(1).ext, name(2).ext...
const getFreeName = async (
  directory: string,
  baseName: string,
  extension: string,
) => {
  let name = baseName;
  for (let i = 1; ; i++) {
    const info = await FileSystem.getInfoAsync(
      `${directory}${name}.${extension}`,
    );
    if (!info.exists) {
      return name;
    }
    name = `${baseName}(${i})`;
  }
};

export const DownloadModal = ({
  modalVisible,
  setModalVisible,
  directoryModalVisible,
  setDirectoryModalVisible,
  mediaInfos,
}: DLModal) => {
  const [folders, setFolders] = useState<FolderType[]>([]);
  const windowWidth = Dimensions.get('window').width;
  const [currentFolder, setCurrentFolder] = useState<FolderType | null>(null);
  const [finalTitle, setFinalTitle] = useState(mediaInfos.title);
  const [isDownloading, setIsDownloading] = useState(false);

  const loadFolders = async (folderId: number | null) => {
    const fetchedFolders = await fetchFiles(folderId, 'folders');
    setFolders(fetchedFolders);
  };

  const handleFolderClick = async (folderId: number) => {
    setCurrentFolder(await getFolderInfo(folderId));
  };

  const handleBackClick = async () => {
    const parentId = currentFolder?.parent_id ?? null;
    setCurrentFolder(parentId === null ? null : await getFolderInfo(parentId));
  };

  useEffect(() => {
    if (directoryModalVisible) {
      loadFolders(currentFolder?.id ?? null);
    }
  }, [directoryModalVisible, currentFolder]);

  const closeWebViewTransaction = () => {
    setDirectoryModalVisible(false);
    setModalVisible(false);
  };

  const getMediaTitle = async (url: string) => {
    try {
      const response = await fetch(
        `${API_URL}/getMediaInfo?url=${encodeURIComponent(url)}`,
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      return data.title;
    } catch (error) {
      console.warn('Error fetching media info:', error);
      return null;
    }
  };

  // use the title of the page until the server answers
  useEffect(() => {
    if (!modalVisible) {
      return;
    }
    let isCancelled = false;
    setFinalTitle(mediaInfos.title);
    getMediaTitle(mediaInfos.url).then(title => {
      if (title && !isCancelled) {
        setFinalTitle(title);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [modalVisible, mediaInfos]);

  const getThumbnail = async (fileUri: string, name: string, time: number) => {
    try {
      const {uri} = await Thumb.getThumbnailAsync(fileUri, {time});
      const path = `${toAbsolute(THUMBNAILS)}${name}_${Date.now()}.jpg`;
      await FileSystem.moveAsync({from: uri, to: path});
      return path;
    } catch (error) {
      console.warn('Erreur en générant la miniature:', error);
      return null;
    }
  };

  const handleDownload = async () => {
    const isAudio = mediaInfos.url.includes('soundcloud.com/'); // same rule as the server
    const extension = isAudio ? 'mp3' : 'mp4';
    const directory = currentFolder?.path ?? ROOT;
    let fileUri: string | null = null;

    setIsDownloading(true);
    try {
      const name = await getFreeName(
        directory,
        toFileName(finalTitle),
        extension,
      );
      fileUri = `${directory}${name}.${extension}`;

      await downloadMedia(mediaInfos.url, fileUri);

      const info = await FileSystem.getInfoAsync(fileUri);
      const duration = await getMediaDuration(fileUri);
      const thumbnail = isAudio
        ? null
        : await getThumbnail(
            fileUri,
            name,
            Math.min(10000, Math.round(duration * 500)),
          );

      await insertFile({
        name,
        folder_id: currentFolder?.id ?? null,
        thumbnail,
        date: new Date().toISOString().split('T')[0],
        duration,
        size: info.exists ? info.size : 0,
        extension,
      });

      closeWebViewTransaction();
    } catch (error) {
      console.warn('Erreur lors du téléchargement:', error);
      // don't keep a partial file or the error page of the server
      if (fileUri) {
        await FileSystem.deleteAsync(fileUri, {idempotent: true});
      }
      Alert.alert(
        'Téléchargement impossible',
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      {modalVisible && (
        <View
          style={{
            position: 'absolute',
            left: '50%',
            top: '90%',
            transform: [{translateX: -160}, {translateY: -100}],
            backgroundColor: 'darkgray',
            width: 320,
            height: 100,
            zIndex: 9999,
          }}>
          <Text>Voulez-vous télécharger ce média ?</Text>
          <Button
            title="Télécharger"
            onPress={() => setDirectoryModalVisible(true)}
          />
          <Button
            title="Fermer"
            onPress={() => {
              setModalVisible(false);
            }}
          />
        </View>
      )}
      {directoryModalVisible && (
        <Modal animationType="slide" transparent={true}>
          <View
            style={{
              flex: 1,
              justifyContent: 'center',
              alignItems: 'center',
              marginTop: 22,
              backgroundColor: 'rgba(0, 0, 0, 0.5)', // Fond semi-transparent
            }}>
            <View
              style={{
                width: windowWidth, // Largeur du contenu du modal
                height: '100%', // Hauteur du contenu du modal
                backgroundColor: '#292929', // Couleur de fond du contenu
                borderRadius: 10, // Bordures arrondies
                paddingVertical: 20, // Espace interne
                alignItems: 'center', // Centrer horizontalement le contenu
                shadowColor: '#000', // Ombre
                shadowOffset: {width: 0, height: 2},
                shadowOpacity: 0.25,
                shadowRadius: 4,
                elevation: 5,
              }}>
              <View
                style={{borderBottomWidth: 2, paddingBottom: 6, width: '100%'}}>
                <Text
                  style={{fontSize: 20, fontWeight: 'bold', marginBottom: 20}}>
                  Nom du fichier :{' '}
                </Text>
                <TextInput
                  value={finalTitle}
                  onChangeText={setFinalTitle}
                  style={{borderWidth: 2, width: 300}}
                />
              </View>

              <Text
                style={{fontSize: 20, fontWeight: 'bold', marginBottom: 20}}>
                Choisissez un dossier
              </Text>

              <View
                style={{
                  width: '100%',
                  height: '60%',
                  backgroundColor: 'red',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  padding: 10,
                }}>
                <View
                  style={{
                    width: '100%',
                    height: '10%',
                    backgroundColor: 'blue',
                    flexDirection: 'row',
                    alignItems: 'center',
                  }}>
                  <PlayerBtn
                    onPress={() => handleBackClick()}
                    size={30}
                    svgPaths={[
                      'M11.67 3.87L9.9 2.1L0 12l9.9 9.9l1.77-1.77L3.54 12z',
                    ]}
                    style={{borderRadius: 100, marginLeft: 20}}
                    fill="#2F7CF6"
                  />
                  <Text>{currentFolder ? currentFolder.name : 'Racine'}</Text>
                </View>
                {folders.map(item => {
                  return (
                    <React.Fragment key={item.id}>
                      <FileThumbnail
                        data={item}
                        onSelect={() => handleFolderClick(item.id)}
                        onLongPress={() => {}}
                        onPressOut={() => {}}
                      />
                    </React.Fragment>
                  );
                })}
              </View>

              <View>
                {isDownloading ? (
                  <ActivityIndicator />
                ) : (
                  <Pressable onPress={handleDownload}>
                    <Text>Télécharger ici</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => setDirectoryModalVisible(false)}>
                  <Text>Fermer</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
};
