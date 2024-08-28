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
import {insertFile, FileData} from '@/functions/create';
import {fetchFiles, getFolderInfo} from '@/functions/read';
import FileThumbnail from '@/components/FileThumnail';
import PlayerBtn from '@/components/Buttons/PlayerBtn';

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
  const [folders, setFolders] = useState([]);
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

  const convertMedia = async (
    uri: string,
    name: string,
    cleanedTitle: string,
  ) => {
    try {
      console.log('URI:', uri);
      const extension = uri.split('.').pop();

      let sound = new Sound(uri, '', async error => {
        if (error) {
          console.log('Erreur lors du chargement du son:', error);
          return;
        }

        // Obtention de la durée
        let duration = sound.getDuration();
        console.log('Durée:', duration);

        // Obtenir les informations du fichier
        const fileInfo = await FileSystem.getInfoAsync(uri, {size: true});

        if (fileInfo.exists && !fileInfo.isDirectory) {
          const date = new Date().toISOString().split('T')[0];
          const data: FileData = {
            name: name,
            file_name: cleanedTitle,
            folder_id: currentFolder.id || null,
            date: date,
            duration: duration,
            size: fileInfo.size,
            extension: extension,
          };

          // Insérer les informations du fichier dans la base de données
          insertFile(data)
            .then(() => {
              console.log('Fichier inséré');
            })
            .catch(error => {
              console.log("Erreur lors de l'insertion du fichier:", error);
            });
        } else {
          console.log("Le fichier n'existe pas");
        }
      });
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const handleDownload = async (url: string) => {
    console.log('Téléchargement du média' + url);

    const cleanedTitle = mediaInfos.title.replace(/[^a-zA-Z0-9]/g, '');
    let directory = currentFolder.path || FileSystem.documentDirectory;
    const extension = uri.includes('soundcloud') ? '.mp3' : '.mp4';
    let fileUri = `${directory}${cleanedTitle}${extension}`;

    // verify if file already exists
    let counter = 1;
    while (await FileSystem.getInfoAsync(fileUri).then(info => info.exists)) {
      fileUri = `${directory}${cleanedTitle}(${counter})${extension}`;
      counter++;
    }

    if (uri.includes('soundcloud')) {
      const url = `http://192.168.1.34:3000/convert?url=${encodeURIComponent(
        mediaInfos.url,
      )}&title=${cleanedTitle}`;
      const response = await fetch(url);
      const blob = await response.blob();

      const reader = new FileReader();
      reader.onload = async function () {
        if (typeof reader.result === 'string') {
          const base64data = reader.result.split(',')[1];
          await FileSystem.writeAsStringAsync(fileUri, base64data, {
            encoding: FileSystem.EncodingType.Base64,
          });
          convertMedia(fileUri, mediaInfos.title, cleanedTitle + '.mp3');
        }
      };
      reader.readAsDataURL(blob);
      console.log(`Fichier téléchargé et sauvegardé à ${fileUri}`);

      closeWebViewTransaction();
    } else {
      // try {
      //   const download = FileSystem.createDownloadResumable(
      //     mediaInfos.url,
      //     fileUri,
      //   );
      //   const {uri: downloadedUrl} = await download.downloadAsync();
      //   console.log(`Fichier téléchargé et sauvegardé à ${downloadedUrl}`);

      //   convertMedia(downloadedUrl, mediaInfos.title, cleanedTitle + '.mp4');
      //   closeWebViewTransaction();
      // } catch (error) {
      //   console.log(`Erreur: ${error}`);
      // }

      try {
        const response = await fetch(mediaInfos.url);
        const blob = await response.blob();

        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            const base64data = reader.result.split(',')[1];
            await FileSystem.writeAsStringAsync(fileUri, base64data, {
              encoding: FileSystem.EncodingType.Base64,
            });
            console.log(`Fichier téléchargé et sauvegardé à ${fileUri}`);
            convertMedia(fileUri, mediaInfos.title, cleanedTitle + extension);
            closeWebViewTransaction();
          }
        };
        reader.readAsDataURL(blob);
      } catch (error) {
        console.log(`Erreur lors du téléchargement: ${error}`);
      }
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
                  value={mediaInfos.title}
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
