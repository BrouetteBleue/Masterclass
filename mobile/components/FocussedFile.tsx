import React, {useState, useEffect} from 'react';
import {BlurView} from '@react-native-community/blur';
import {
  SafeAreaView,
  View,
  Dimensions,
  Text,
  Image,
  Pressable,
  TextInput,
} from 'react-native';
import {useFocussedFile} from '@/hooks/useFocussedFile';
import {renameFile, deleteFile, updateFile} from '@/functions/Files';
import {deleteFolder, renameFolder} from '@/functions/Folders';
import {FocussedFileType, FileExplorerOptions} from '@/utils/constants';
import {EventRegister} from 'react-native-event-listeners';
import {isFile} from '@/utils/utils';
import {update} from 'lodash';

interface FocussedFileProps {
  file: FileType | FolderType;
  type: FocussedFileType;
  x: number;
  y: number;
}

export const FocussedFile = ({file, type, x, y}: FocussedFileProps) => {
  const windowHeight = Dimensions.get('window').height;
  const windowWidth = Dimensions.get('window').width;
  const [thumbnail, setThumbnail] = useState<{uri: string} | undefined>(
    undefined,
  );
  const [selectedOption, setSelectedOption] = useState<FileExplorerOptions>(
    FileExplorerOptions.None,
  );
  const {setFocussedFile} = useFocussedFile();

  useEffect(() => {
    if (type === FocussedFileType.Folder) {
      setThumbnail(require('@/assets/folder.png'));
    } else {
      isFile(file) && file.thumbnail
        ? setThumbnail({uri: file.thumbnail})
        : setThumbnail(require('@/assets/folder.png'));
    }
  }, [file.id]);

  const DeleteModal = () => {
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

  const handleDelete = async () => {
    console.log('delete', file.id, 'type', type);
    type === FocussedFileType.Folder
      ? await deleteFolder(file.id)
          .then(() => {
            EventRegister.emit('refreshHome');
            setFocussedFile(null, null);
          })
          .catch(error => {
            console.log('error', error);
          })
      : await deleteFile(file.id)
          .then(() => {
            EventRegister.emit('refreshHome');
            console.log('file deleted');
          })
          .catch(error => {
            console.log('error', error);
          });
    setFocussedFile(null, null);
  };

  interface RenameModalProps {
    file: FileType | FolderType;
    onRename: (newName: string) => void;
    onCancel: () => void;
  }

  const RenameModal = React.memo(
    ({file, onRename, onCancel}: RenameModalProps) => {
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
    },
  );

  const handleRename = async (newName: string) => {
    console.log('rename', file.id);

    if (isFile(file)) {
      const newFile: FileType = {
        ...file, // spread operator to copy all the properties of the file
        name: newName,
      };

      const oldFile: FileType = {
        ...file,
      };

      await updateFile(oldFile, newFile)
        .then(() => {
          EventRegister.emit('refreshHome');
          setFocussedFile(null, null);
        })
        .catch(error => {
          console.log('error', error);
          setFocussedFile(null, null);
        });
    } else {
      await renameFolder(file.id, newName)
        .then(() => {
          EventRegister.emit('refreshHome');
          setFocussedFile(null, null);
        })
        .catch(error => {
          console.log('error', error);
          setFocussedFile(null, null);
        });
    }
  };

  const MenuModal = () => {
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
            blurType="dark"
            blurAmount={10}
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

  const RenderComponent = () => {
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
        return <DeleteModal />;
      case FileExplorerOptions.None:
        return <MenuModal />;
      default:
        return <MenuModal />;
    }
  };

  return <RenderComponent />;
};
