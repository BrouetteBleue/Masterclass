import {StyleSheet, View, ScrollView} from 'react-native';
import React, {useEffect, useCallback, useState} from 'react';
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
import AppText from '@/components/ui/AppText';
import EmptyState from '@/components/ui/EmptyState';
import {colors, spacing} from '@/theme';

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
  const [isLoaded, setIsLoaded] = useState(false); // no empty state before the first answer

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
      setCurrentTitle(route.params?.title || 'Bibliothèque'); // set title

      // determine if back button should be shown
      setCanGoBack(navigation.getState().index > 0);

      const folder = route.params?.folder ?? null;
      setFolderId(folder);

      // ignore the result if another folder was opened in the meantime
      const request = new AbortController();
      fetchFiles(folder, 'all')
        .then(result => {
          if (!request.signal.aborted) {
            setData(result);
            setIsLoaded(true);
          }
        })
        .catch(err => {
          console.log(err);
        });

      return () => request.abort();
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

  const folders = data.filter(item => !isFile(item));
  const files = data.filter(isFile);

  const renderItem = (item: FileType | FolderType) => (
    <FileThumbnail
      key={`${isFile(item) ? 'file' : 'folder'}-${item.id}`}
      data={item}
      onSelect={(id, param) => {
        // a file gives its url, a folder its name
        if (isFile(item)) {
          handleFilePress(id, param);
        } else {
          handleFolderPress(id, param);
        }
      }}
      onLongPress={(file, type) => {
        handleLongPress(file, type);
      }}
      onPressOut={handlePressOut}
    />
  );

  return (
    <ScrollView
      style={{flex: 1, backgroundColor: colors.background}}
      contentContainerStyle={styles.content}>
      {isLoaded && data.length === 0 && (
        <EmptyState
          icon="library"
          title="Ce dossier est vide"
          message="Télécharge un média depuis l'onglet Explorer, ou crée un dossier avec le bouton + en haut."
        />
      )}
      {folders.length > 0 && (
        <View style={styles.section}>
          <AppText variant="overline" color="tertiary">
            Dossiers
          </AppText>
          <View style={[styles.grid, {rowGap: spacing.md}]}>
            {folders.map(renderItem)}
          </View>
        </View>
      )}
      {files.length > 0 && (
        <View style={styles.section}>
          <AppText variant="overline" color="tertiary">
            Médias · {files.length}
          </AppText>
          <View style={[styles.grid, {rowGap: spacing.xl}]}>
            {files.map(renderItem)}
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: 160, // room for the reduced player
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
  },
});
