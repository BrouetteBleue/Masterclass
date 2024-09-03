import React, {useState, useEffect} from 'react';
import {
  Text,
  View,
  Pressable,
  TextInput,
  Button,
  Modal,
  Dimensions,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import Sound from 'react-native-sound';
import {insertFile, fetchFiles} from '@/functions/Files';
import {getFolderInfo} from '@/functions/Folders';
import FileThumbnail from '@/components/FileThumnail';
import PlayerBtn from '@/components/Buttons/PlayerBtn';
import * as Thumb from 'expo-video-thumbnails';

export const DownloadModal = ({
  modalVisible,
  setModalVisible,
  directoryModalVisible,
  setDirectoryModalVisible,
  mediaInfos,
  uri,
}: DLModal) => {
  //   const [modalVisible, setModalVisible] = useState(false);
  //   const [directoryModalVisible, setDirectoryModalVisible] = useState(false);
  const [folders, setFolders] = useState<Folder[]>([]);
  // const [mediaInfos, setMediaInfos] = useState({url: '', title: ''});
  const [isMessageProcessing, setIsMessageProcessing] = useState(false);
  const windowWidth = Dimensions.get('window').width;
  const windowHeight = Dimensions.get('window').height - 90;
  const [currentFolder, setCurrentFolder] = useState<Folder>({
    id: null,
    name: null,
    parentId: null,
    path: null,
  });
  const [finalTitle, setFinalTitle] = useState(mediaInfos.title);

  const loadFolders = async (folderId: number | null) => {
    const fetchedFolders = await fetchFiles(folderId, 'folders');
    setFolders(fetchedFolders);

    console.log('Dossiers:', fetchedFolders);
    console.log('Dossier actuel:', currentFolder);
  };

  const handleFolderClick = async (folderId: number) => {
    const folderInfo = await getFolderInfo(folderId);
    setCurrentFolder({
      id: folderId,
      parentId: folderInfo.parent_id,
      name: folderInfo.name,
      path: folderInfo.path,
    });
    await loadFolders(folderId);
  };

  const handleBackClick = async () => {
    if (currentFolder.parentId !== null) {
      const parentFolderInfo = await getFolderInfo(currentFolder.parentId);
      setCurrentFolder({
        id: parentFolderInfo.id,
        parentId: parentFolderInfo.parent_id,
        name: parentFolderInfo.name,
        path: parentFolderInfo.path,
      });
      await loadFolders(parentFolderInfo.id);
    } else {
      setCurrentFolder({
        id: null,
        parentId: null,
        name: 'Racine',
        path: FileSystem.documentDirectory,
      });
      await loadFolders(null);
    }
  };

  useEffect(() => {
    if (directoryModalVisible) {
      loadFolders(currentFolder.id);
    }
  }, [directoryModalVisible, currentFolder.id]);

  const closeWebViewTransaction = () => {
    setDirectoryModalVisible(false);
    setModalVisible(false);
    setIsMessageProcessing(false);
  };

  const getMediaTitle = async (url: string) => {
    try {
      const response = await fetch(
        `http://192.168.1.34:3000/getMediaInfo?url=${encodeURIComponent(url)}`,
      );
      const data = await response.json();
      return data.title;
    } catch (error) {
      console.error('Error fetching media info:', error);
      return null;
    }
  };

  useEffect(() => {
    if (modalVisible) {
      const fetchTitle = async () => {
        const fetchedTitle = await getMediaTitle(uri);
        if (fetchedTitle) {
          setFinalTitle(fetchedTitle);
        }
      };

      const timeoutId = setTimeout(() => {
        if (!finalTitle) {
          setFinalTitle(mediaInfos.title);
        }
      }, 2000); // Délai de 2 secondes

      fetchTitle();

      return () => clearTimeout(timeoutId); // Nettoyage du timeout si le composant est démonté
    }
  }, [modalVisible, uri, mediaInfos.title]);

  const handleDownload = async (url: string) => {
    try {
      console.log(
        'Téléchargement du média : ' + url + ' média : ' + finalTitle,
      );

      const cleanedTitle = finalTitle.replace(/[^a-zA-Z0-9]/g, '');
      let directory = currentFolder.path || FileSystem.documentDirectory;

      const isAudio =
        url.includes('soundcloud') ||
        url.endsWith('.mp3') ||
        mediaInfos.url.includes('audio');
      const extension = isAudio ? 'mp3' : 'mp4';

      let fileUri = `${directory}${cleanedTitle}.${extension}`;

      let counter = 1;
      while (await FileSystem.getInfoAsync(fileUri).then(info => info.exists)) {
        fileUri = `${directory}${cleanedTitle}(${counter}).${extension}`;
        counter++;
      }

      const api = `http://192.168.1.34:3000/getVideoUrl?url=${encodeURIComponent(
        mediaInfos.url,
      )}`;
      const downloadRes = await FileSystem.downloadAsync(api, fileUri);

      console.log(`Fichier téléchargé et sauvegardé à ${downloadRes.uri}`);

      if (isAudio) {
        await convertMedia(downloadRes.uri, finalTitle, cleanedTitle);
      }

      let thumbnailPath = null;

      try {
        const {uri} = await Thumb.getThumbnailAsync(fileUri, {
          time: 10000, // Par exemple, 10 secondes dans la vidéo
        });

        thumbnailPath = `${FileSystem.documentDirectory}thumbnails/${cleanedTitle}_thumb.jpg`;

        await FileSystem.moveAsync({
          from: uri,
          to: thumbnailPath,
        });

        console.log('Miniature générée et sauvegardée à', thumbnailPath);
      } catch (error) {
        console.error('Erreur en générant la miniature:', error);
      }

      await insertFileInDatabase(downloadRes.uri, cleanedTitle, thumbnailPath, extension);

      closeWebViewTransaction();
    } catch (error) {
      console.error('Erreur lors du téléchargement:', error);
    }
  };

  const insertFileInDatabase = async (
    uri: string,
    cleanedTitle: string,
    thumbnailPath: string | null,
    extension: string,
  ) => {
    try {
      // Obtenir les informations du fichier
      const fileInfo = await FileSystem.getInfoAsync(uri, {size: true});

      if (fileInfo.exists && !fileInfo.isDirectory) {
        const date = new Date().toISOString().split('T')[0];
        const data: File = {
          name: cleanedTitle + '.' + extension,
          file_name: cleanedTitle + '.' + extension,
          folder_id: currentFolder.id || null,
          thumbnail: thumbnailPath,
          date: date,
          duration: 0, // Ajoutée après la conversion si c'est un fichier audio
          size: fileInfo.size,
          extension: extension,
        };

        // Insérer les informations du fichier dans la base de données
        await insertFile(data);
        console.log('Fichier inséré');
      } else {
        console.log("Le fichier n'existe pas");
      }
    } catch (error) {
      console.error(
        "Erreur lors de l'insertion du fichier dans la base de données:",
        error,
      );
    }
  };

  const convertMedia = async (
    uri: string,
    name: string,
    cleanedTitle: string,
  ) => {
    try {
      console.log('URI:', uri);
      let sound = new Sound(uri, '', async error => {
        if (error) {
          console.log('Erreur lors du chargement du son:', error);
          return;
        }

        // Obtention de la durée
        let duration = sound.getDuration();
        console.log('Durée:', duration);

        // Mise à jour des informations du fichier dans la base de données avec la durée
        await updateFileWithDuration(cleanedTitle, duration);
      });
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const updateFileWithDuration = async (
    cleanedTitle: string,
    duration: number,
  ) => {
    try {
      // Mise à jour de la durée dans la base de données
      await updateFile(cleanedTitle, {duration: duration.toString()});
      console.log('Durée mise à jour dans la base de données');
    } catch (error) {
      console.error(
        'Erreur lors de la mise à jour de la durée dans la base de données:',
        error,
      );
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
              setIsMessageProcessing(false);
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
                  <Text>
                    {currentFolder.id ? currentFolder.name : 'Racine'}
                  </Text>
                </View>
                {folders.map(item => {
                  return (
                    <React.Fragment key={item.id}>
                      <FileThumbnail
                        data={item}
                        onSelect={() => handleFolderClick(item.id)}
                      />
                    </React.Fragment>
                  );
                })}
              </View>

              <View>
                <Pressable onPress={() => handleDownload(uri)}>
                  <Text>Télécharger ici</Text>
                </Pressable>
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
