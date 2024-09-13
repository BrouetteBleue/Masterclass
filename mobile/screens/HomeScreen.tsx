import {StyleSheet, View, ScrollView, SafeAreaView} from 'react-native';
import React, {useState, useEffect, useCallback} from 'react';
import * as FileSystem from 'expo-file-system';
import FileThumbnail from '@/components/FileThumnail';
import {createStackNavigator} from '@react-navigation/stack';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {useNavigationContext} from '@/hooks/useHeaderContext';
import {useFocusEffect} from '@react-navigation/native';
import {fetchFiles, getAll} from '@/functions/Files';
import {useRefreshContext} from '@/hooks/useRefreshHomeContext';
import {audioFormats} from '@/utils/constants';
import {isFile} from '@/utils/utils';

const Stack = createStackNavigator();

export const FileExplorerStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        // presentation: 'modal',
      }}>
      <Stack.Screen
        name="FileExplorer"
        component={HomeScreen}
        initialParams={{folderPath: FileSystem.documentDirectory}} // define root folder
      />
    </Stack.Navigator>
  );
};

export const HomeScreen = ({route, navigation}) => {
  const {setCurrentUrl, setData, data} = useCurrentUrl();
  const {setCurrentTitle, setCanGoBack, setFolderId} = useNavigationContext();
  const {refresh} = useRefreshContext();
  // const [data, setData] = useState<(FileType | FolderType)[]>([]);

  const handleFolderPress = (id: number, subFolderName: string) => {
    console.log('Folder Pressed:', id, subFolderName);
    setCurrentTitle(subFolderName);
    setCanGoBack(true);
    setFolderId(id);
    navigation.push('FileExplorer', {folder: id, title: subFolderName});
  };

  const handleFilePress = (id: number, url: string) => {
    const isAudio = (url: string): boolean => {
      const result = audioFormats.some(format => {
        const isFormatInUrl = url.toLowerCase().includes(format);
        return isFormatInUrl;
      });
      return result;
    };
    // console.log('test is audio : ' + isAudio(url));
    isAudio(url) ? setCurrentUrl(url, id, true) : setCurrentUrl(url, id, false);

    // console.log('EEEEEEEEEEEEEEEEEEEEE' + url);
    // console.log(url);
  };

  useFocusEffect(
    useCallback(() => {
      const route = navigation.getState().routes[navigation.getState().index];
      setCurrentTitle(route.params?.title || 'Home'); // set title

      // determine if back button should be shown
      setCanGoBack(navigation.getState().index > 0);

      if (!route.params?.folder) {
        setFolderId(null);
      }

      console.log('current folder : ' + route.params?.folder);
      console.log(
        'FILE SYSTEM DOCUMENT DIRECTORY' + FileSystem.documentDirectory,
      );

      fetchFiles(route.params?.folder || null, 'all')
        .then(result => {
          // result.map(item => {
          //   console.log('AAAAAAAAAA' + item.name);
          // });
          setData(result);
        })
        .catch(err => {
          console.log(err);
        });

      console.log(route.params?.folderPath);
    }, [navigation, refresh]),
  );

  // debug function
  const logFiles = async () => {
    try {
      const dirUri = FileSystem.documentDirectory;
      if (dirUri) {
        // const files = await FileSystem.readDirectoryAsync(dirUri);
        // console.log('Files in Document Directory:');
        // files.forEach((fileName, index) => {
        //   console.log(`${index + 1}. ${fileName}`);
        // });
      }

      console.log('Files in Database:');
      // const filesArray = await getAll();
      // filesArray.forEach((file, index) => {
      //   console.log(`${index + 1} 111111111111111. ${file.name}`);
      // });
    } catch (error) {
      console.error('Error reading document directory:', error);
    }
  };

  useEffect(() => {
    logFiles();
  }, []);

  const styles = StyleSheet.create({
    container: {
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'flex-start',
      flexDirection: 'row',
      flexWrap: 'wrap',
      padding: 10,
      width: '100%',
      height: '100%',
      minHeight: '100%',
    },
    // ...
  });
  return (
    <SafeAreaView>
      <ScrollView style={{minHeight: '100%', backgroundColor: '#fff'}}>
        <View style={styles.container}>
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
                      handleFolderPress(id, name); // Ici, param est un objet { id, name }
                    }}
                  />
                </React.Fragment>
              );
            }
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};
