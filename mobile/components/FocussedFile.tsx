import React, {useState, ComponentRef, RefObject} from 'react';
import {BlurView} from 'expo-blur';
import {
  Alert,
  View,
  Dimensions,
  Text,
  Image,
  Pressable,
  TextInput,
} from 'react-native';
import {useFocussedFile} from '@/hooks/useFocussedFile';
import {deleteFile, updateFile} from '@/functions/Files';
import {deleteFolder, renameFolder} from '@/functions/Folders';
import {FocussedFileType, FileExplorerOptions} from '@/utils/constants';
import {EventRegister} from 'react-native-event-listeners';
import {isFile} from '@/utils/utils';

interface FocussedFileProps {
  file: FileType | FolderType;
  type: FocussedFileType;
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
}

interface RenameModalProps {
  file: FileType | FolderType;
  onRename: (newName: string) => void;
  onCancel: () => void;
}

const RenameModal = ({file, onRename, onCancel}: RenameModalProps) => {
  const windowHeight = Dimensions.get('window').height;
  const windowWidth = Dimensions.get('window').width;
  const [newName, setNewName] = useState(file.name);

  return (
    <View
      style={{
        position: 'absolute',
        width: windowWidth,
        height: windowHeight,
        backgroundColor: 'rgba(0,0,0,0.5)',
        zIndex: 10,
      }}>
      <View
        style={{
          position: 'absolute',
          width: windowWidth * 0.6,
          height: windowHeight * 0.3,
          backgroundColor: 'white',
          zIndex: 11,
          top: '50%',
          left: '50%',
          transform: [
            {translateX: -windowWidth * 0.3},
            {translateY: -windowHeight * 0.15},
          ],
          borderRadius: 20,
        }}>
        <TextInput
          value={newName}
          onChangeText={setNewName}
          autoFocus={true}
          style={{borderWidth: 1, padding: 10, margin: 10}}
        />
        <Pressable
          style={{
            backgroundColor: 'red',
            padding: 10,
            borderRadius: 10,
            margin: 10,
          }}
          onPress={() => onRename(newName)}>
          <Text style={{color: 'white'}}>Renommer</Text>
        </Pressable>
        <Pressable
          style={{
            backgroundColor: 'green',
            padding: 10,
            borderRadius: 10,
            margin: 10,
          }}
          onPress={onCancel}>
          <Text style={{color: 'white'}}>Annuler</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const FocussedFile = ({file, type, blurTarget}: FocussedFileProps) => {
  const windowHeight = Dimensions.get('window').height;
  const windowWidth = Dimensions.get('window').width;
  const thumbnail =
    isFile(file) && file.thumbnail
      ? {uri: file.thumbnail}
      : type === FocussedFileType.Audio
        ? require('@/assets/music.png')
        : require('@/assets/folder.png');
  const [selectedOption, setSelectedOption] = useState<FileExplorerOptions>(
    FileExplorerOptions.None,
  );
  const {setFocussedFile} = useFocussedFile();

  const renderDeleteModal = () => {
    return (
      <View
        style={{
          position: 'absolute',
          width: windowWidth,
          height: windowHeight,
          backgroundColor: 'rgba(0,0,0,0.5)',
          zIndex: 10,
        }}>
        <View
          style={{
            position: 'absolute',
            width: windowWidth * 0.6,
            height: windowHeight * 0.3,
            backgroundColor: 'white',
            zIndex: 11,
            top: '50%',
            left: '50%',
            transform: [
              {translateX: -windowWidth * 0.3},
              {translateY: -windowHeight * 0.15},
            ],
            borderRadius: 20,
          }}>
          <Text>Êtes-vous sûr de vouloir supprimer ce fichier ?</Text>
          <Pressable
            style={{
              backgroundColor: 'red',
              padding: 10,
              borderRadius: 10,
              margin: 10,
            }}
            onPress={handleDelete}>
            <Text style={{color: 'white'}}>Supprimer</Text>
          </Pressable>
          <Pressable
            style={{
              backgroundColor: 'green',
              padding: 10,
              borderRadius: 10,
              margin: 10,
            }}
            onPress={() => {
              setSelectedOption(FileExplorerOptions.None);
            }}>
            <Text style={{color: 'white'}}>Annuler</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  // run an action on the file, refresh the list, and tell the user if it failed
  const runAction = async (action: () => Promise<void>, errorTitle: string) => {
    try {
      await action();
      EventRegister.emit('refreshHome');
    } catch (error) {
      console.log(errorTitle, error);
      Alert.alert(
        errorTitle,
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setFocussedFile(null, null);
    }
  };

  const handleDelete = () =>
    runAction(
      () =>
        type === FocussedFileType.Folder
          ? deleteFolder(file.id)
          : deleteFile(file.id),
      'Suppression impossible',
    );

  const handleRename = (newName: string) =>
    runAction(
      () =>
        isFile(file)
          ? updateFile(file, {...file, name: newName})
          : renameFolder(file.id, newName),
      'Renommage impossible',
    );

  const renderMenuModal = () => {
    return (
      <>
        <Pressable
          style={{
            position: 'absolute',
            width: windowWidth,
            height: windowHeight,
            opacity: 1,
            //   backgroundColor: 'blue',
            //   zIndex: -10,
          }}
          onPress={() => {
            setFocussedFile(null, null);
          }}>
          <BlurView
            style={{
              position: 'absolute',
              width: windowWidth,
              height: windowHeight,
            }}
            tint="dark"
            intensity={50}
            blurTarget={blurTarget}
            blurMethod="dimezisBlurViewSdk31Plus"
          />
          <View
            style={{
              position: 'absolute',
              width: windowWidth * 0.6,
              //   height: windowHeight,
              justifyContent: 'flex-start',
              alignItems: 'center',
              alignSelf: 'center',
              top: '10%',
              // backgroundColor: 'white',
              borderBottomLeftRadius: 20,
              borderBottomRightRadius: 20,
            }}>
            <Image source={thumbnail} style={{width: 100, height: 70}} />
            <View
              style={{
                width: '100%',
                // height: '100%',
                marginTop: 20,
                backgroundColor: 'white',
                borderRadius: 20,
                paddingTop: 10,
              }}>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: 'bold',
                  borderBottomWidth: 1,
                }}>
                {file.name}
              </Text>
              <Pressable
                style={{
                  width: '100%',
                  padding: 10,
                  borderBottomWidth: 1,
                  borderColor: 'black',
                }}
                onPress={() => setSelectedOption(FileExplorerOptions.Rename)}>
                <Text>Rennomer </Text>
              </Pressable>
              <Pressable
                style={{
                  width: '100%',
                  padding: 10,
                  borderBottomWidth: 1,
                  borderColor: 'black',
                }}
                onPress={() => setSelectedOption(FileExplorerOptions.Delete)}>
                <Text>Supprimer </Text>
              </Pressable>
              <Pressable
                style={{
                  width: '100%',
                  padding: 10,
                  borderBottomWidth: 1,
                  borderColor: 'black',
                }}
                onPress={() => setSelectedOption(FileExplorerOptions.Move)}>
                <Text>Déplacer </Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </>
    );
  };

  const handleCancel = () => {
    setSelectedOption(FileExplorerOptions.None);
  };

  switch (selectedOption) {
    case FileExplorerOptions.Rename:
      return (
        <RenameModal
          file={file}
          onRename={handleRename}
          onCancel={handleCancel}
        />
      );
    case FileExplorerOptions.Delete:
      return renderDeleteModal();
    default:
      return renderMenuModal();
  }
};
