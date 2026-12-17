// WrapperComponent to display the media player over all the screens
import React, {useRef, useEffect, ComponentRef} from 'react';
import {View} from 'react-native';
import {BlurTargetView} from 'expo-blur';
import {SafeAreaView} from 'react-native-safe-area-context';
import BottomTab from '@/components/BottomTab';
import MediaPlayer from '@/components/MediaPlayer';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {NavigationProvider} from '@/hooks/useHeaderContext';
import {RefreshProvider} from '@/hooks/useRefreshHomeContext';
import {EventRegister} from 'react-native-event-listeners';
import {FocussedFile} from '@/components/FocussedFile';
import {useFocussedFile} from '@/hooks/useFocussedFile';

const WrapperComponent = () => {
  const {currentUrl, isAudio, id, setCurrentUrl} = useCurrentUrl();
  const {focussedFile, fileType} = useFocussedFile();
  const blurTarget = useRef<ComponentRef<typeof View>>(null); // what is blurred behind the file options

  useEffect(() => {
    // LISTENER
    const listener = EventRegister.addEventListener('closeMediaPlayer', () => {
      setCurrentUrl(null, null, false);
    });
    return () => {
      if (typeof listener === 'string') {
        EventRegister.removeEventListener(listener);
      }
    };
  }, [setCurrentUrl]);

  return (
    <>
      <NavigationProvider>
        <RefreshProvider>
          <BlurTargetView ref={blurTarget} style={{flex: 1}}>
            <BottomTab />
          </BlurTargetView>
        </RefreshProvider>
      </NavigationProvider>
      {/* Full screen, otherwise the reduced player is outside of its parent and
          can't be touched. box-none lets the touches reach the screens below. */}
      <SafeAreaView
        pointerEvents="box-none"
        style={{position: 'absolute', top: 0, left: 0, right: 0, bottom: 0}}>
        {currentUrl && id && (
          <MediaPlayer uri={currentUrl} id={id} isAudio={isAudio} />
        )}
      </SafeAreaView>
      {focussedFile && fileType ? (
        <FocussedFile
          file={focussedFile}
          type={fileType}
          blurTarget={blurTarget}
        />
      ) : null}
    </>
  );
};

export default WrapperComponent;
