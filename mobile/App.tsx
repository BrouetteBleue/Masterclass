import React, {useEffect, useState} from 'react';
import {StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {colors, navigationTheme} from '@/theme';
import WrapperComponent from '@/components/WrapperComponent';
import {initStorage} from '@/functions/Main';
import {initDownloads} from '@/functions/DownloadQueue';
import {CurrentUrlProvider} from '@/hooks/useCurrentUrlContext';
import {FocussedFileProvider} from '@/hooks/useFocussedFile';

export default function App() {
  const [isStorageReady, setIsStorageReady] = useState(false);

  useEffect(() => {
    initStorage()
      .then(() => {
        setIsStorageReady(true);
        initDownloads().catch(error =>
          console.error('Downloads initialization failed', error),
        );
      })
      .catch(error => console.error('Storage initialization failed', error));
  }, []);

  if (!isStorageReady) {
    return null;
  }

  return (
    <SafeAreaProvider style={{backgroundColor: colors.background}}>
      <NavigationContainer theme={navigationTheme}>
        <StatusBar barStyle="light-content" />
        <CurrentUrlProvider>
          <FocussedFileProvider>
            <WrapperComponent />
          </FocussedFileProvider>
        </CurrentUrlProvider>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
