import React, {useEffect} from 'react';
import {StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import WrapperComponent from '@/components/WrapperComponent';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createDatabase} from '@/functions/Main';
import {CurrentUrlProvider} from '@/hooks/useCurrentUrlContext';
import {FocussedFileProvider} from '@/hooks/useFocussedFile';
import Constants from 'expo-constants';
import TrackPlayer, {
  Capability,
  AppKilledPlaybackBehavior,
} from 'react-native-track-player';

export default function App() {
  console.log('ICI' + Constants.systemFonts);
  const checkFirstLaunch = async () => {
    try {
      await AsyncStorage.removeItem('hasLaunched');
      const hasLaunched = await AsyncStorage.getItem('hasLaunched');
      if (hasLaunched === null) {
        // first launch
        console.log('First launch, setting up database');

        await AsyncStorage.setItem('hasLaunched', 'true');
        createDatabase();

        const thumbnailDirectory = `${FileSystem.documentDirectory}thumbnails/`;
        const dirInfo = await FileSystem.getInfoAsync(thumbnailDirectory);
        if (!dirInfo.exists) {
          await FileSystem.makeDirectoryAsync(thumbnailDirectory, {
            intermediates: true,
          });
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    const initializePlayer = async () => {
      await TrackPlayer.setupPlayer();
      await TrackPlayer.updateOptions({
        android: {
          appKilledPlaybackBehavior:
            AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
        },
        capabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.SkipToNext,
          Capability.SkipToPrevious,
          Capability.Stop,
        ],
        compactCapabilities: [Capability.Play, Capability.Pause],
      });
      TrackPlayer.setVolume(1);
    };

    initializePlayer();
    checkFirstLaunch();
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar />
        <CurrentUrlProvider>
          <FocussedFileProvider>
            <WrapperComponent />
          </FocussedFileProvider>
        </CurrentUrlProvider>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
