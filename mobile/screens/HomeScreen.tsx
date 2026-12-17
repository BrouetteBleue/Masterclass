import {StyleSheet, View, ScrollView} from 'react-native';
import React, {useEffect, useCallback} from 'react';
import FileThumbnail from '@/components/FileThumnail';
import {createStackNavigator, StackScreenProps} from '@react-navigation/stack';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {useNavigationContext} from '@/hooks/useHeaderContext';
import {useFocusEffect} from '@react-navigation/native';
import {fetchFiles} from '@/functions/Files';
import {useRefreshContext} from '@/hooks/useRefreshHomeContext';
import {FocussedFileType} from '@/utils/constants';
import {isFile, isAudioFile} from '@/utils/utils';
import {useFocussedFile} from '@/hooks/useFocussedFile';
import {EventRegister} from 'react-native-event-listeners';

type FileExplorerParamList = {
  FileExplorer: {folder: number; title: string} | undefined;
};

const Stack = createStackNavigator<FileExplorerParamList>();

export const FileExplorerStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        // presentation: 'modal',
      }}>
      <Stack.Screen name="FileExplorer" component={HomeScreen} />
    </Stack.Navigator>
  );
};

export const HomeScreen = ({
  navigation,
}: StackScreenProps<FileExplorerParamList>) => {
  const {setCurrentUrl, setData, data} = useCurrentUrl();
  const {setCurrentTitle, setCanGoBack, setFolderId} = useNavigationContext();
  const {refresh, triggerRefresh} = useRefreshContext();
  const {setFocussedFile} = useFocussedFile();

  const handleFolderPress = (id: number, subFolderName: string) => {
    console.log('Folder Pressed:', id, subFolderName);
    setCurrentTitle(subFolderName);
    setCanGoBack(true);
    setFolderId(id);
    navigation.push('FileExplorer', {folder: id, title: subFolderName});
  };

  const handleFilePress = (id: number, url: string) => {
    setCurrentUrl(url, id, isAudioFile(url.split('.').pop() ?? ''));
  };

  const handleLongPress = (
    file: FileType | FolderType,
    type: FocussedFileType,
  ) => {
    setFocussedFile(file, type);
    console.log('Long Pressed:', file);
    console.log('Type:', type);
  };

  const handlePressOut = () => {
    // setFocussedFile(null);
    console.log('pressed out');
  };

  useFocusEffect(
    useCallback(() => {
      const route = navigation.getState().routes[navigation.getState().index];
      setCurrentTitle(route.params?.title || 'Home'); // set title

      // determine if back button should be shown
      setCanGoBack(navigation.getState().index > 0);

      const folder = route.params?.folder ?? null;
      setFolderId(folder);

      // ignore the result if another folder was opened in the meantime
      let isCurrent = true;
      fetchFiles(folder, 'all')
        .then(result => {
          if (isCurrent) {
            setData(result);
          }
        })
        .catch(err => {
          console.log(err);
        });

      return () => {
        isCurrent = false;
      };
    }, [navigation, refresh]),
  );

  useEffect(() => {
    const listener = EventRegister.addEventListener('refreshHome', () => {
      console.log('refreshHome');
      triggerRefresh();
    });

    // remove listener when component unmounts
    return () => {
      if (typeof listener === 'string') {
        EventRegister.removeEventListener(listener);
      }
    };
  }, []);

  return (
    <View style={{flex: 1}}>
      <ScrollView style={{minHeight: '100%', backgroundColor: 'white'}}>
        <View style={styles.container}>
          <View
            style={{
              width: '100%',
              // backgroundColor: 'red',
              justifyContent: 'flex-start',
              flexWrap: 'wrap',
              alignItems: 'flex-start',
              flexDirection: 'row',
              rowGap: 10,
            }}>
            {data.map(item => {
              // Vérify if item is a file or a folder
              if (isFile(item)) {
                const key = `file-${item.id}`;
                return (
                  <React.Fragment key={key}>
                    <FileThumbnail
                      data={item}
                      onSelect={(id, url) => {
                        handleFilePress(id, url);
                      }}
                      onLongPress={(file, type) => {
                        handleLongPress(file, type);
                      }}
                      onPressOut={handlePressOut}
                    />
                  </React.Fragment>
                );
              } else {
                const key = `folder-${item.id}`;
                return (
                  <React.Fragment key={key}>
                    <FileThumbnail
                      data={item}
                      onSelect={(id, name) => {
                        handleFolderPress(id, name);
                      }}
                      onLongPress={(file, type) => {
                        handleLongPress(file, type);
                      }}
                      onPressOut={handlePressOut}
                    />
                  </React.Fragment>
                );
              }
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    padding: 10,
    width: '100%',
    height: '100%',
    minHeight: '100%',
  },
});
