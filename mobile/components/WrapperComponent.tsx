// WrapperComponent to display the media player over all the screens
import React, {useState, useEffect} from 'react';
import {BlurView} from '@react-native-community/blur';
import {SafeAreaView, View, Dimensions, Text} from 'react-native';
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
  const [readyToRender, setReadyToRender] = useState(false);
  const {focussedFile, fileType} = useFocussedFile();

  // the render effect before isAudio is set to a value, so we need to wait for it to render the MediaPlayer
  // else it wont detect is it an audio or video file
  useEffect(() => {
    if (currentUrl !== null && typeof isAudio === 'boolean') {
      setReadyToRender(true);
    } else {
      setReadyToRender(false);
    }
  }, [currentUrl, isAudio]);

  useEffect(() => {
    // LISTENER
    const listener = () => {
      EventRegister.addEventListener('closeMediaPlayer', () => {
        console.log('WrapperComponent: closeMediaPlayer');
        setCurrentUrl(null, null, false);
      });
    };
    listener();
  }, []);

  return (
    <>
      <NavigationProvider>
        <RefreshProvider>
          <BottomTab />
        </RefreshProvider>
      </NavigationProvider>
      {/* Ajouter marginTop: 50 si on est sur iphone */}
      <SafeAreaView style={{flex: 1, position: 'absolute', top: 0, left: 0}}>
        {readyToRender && currentUrl && id && (
          <MediaPlayer uri={currentUrl} id={id} isAudio={isAudio} />
        )}
      </SafeAreaView>
      {focussedFile && fileType ? (
        <FocussedFile file={focussedFile} type={fileType} x={0} y={0} />
      ) : null}
    </>
  );
};

export default WrapperComponent;
