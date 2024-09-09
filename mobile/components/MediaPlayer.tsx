import {View, Animated, Text} from 'react-native';
import React, {useState, useEffect, useRef} from 'react';
import {Video, ResizeMode} from 'expo-av';
import MediaPlayerControl from '@/components/MediaPlayerControl';
import {useMediaPlayer} from '@/hooks/useMediaPlayer';
import {usePanResponder} from '@/hooks/usePanResponder';

interface MediaPlayerProps {
  uri: string;
  isAudio: boolean;
}

export default function MediaPlayer({uri, isAudio}: MediaPlayerProps) {
  const [mediaFiles, setMediaFiles] = useState([]);
  const [data, setData] = useState([]);
  const videoRef = useRef<Video>(null);
  const [isMediaControlVisible, setIsMediaControlVisible] = useState(true);
  const [timerId, setTimerId] = useState<any>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  // const [loopState, setLoopState] = useState<LoopState>(LoopState.NoLoop);
  // const [isAtBottom, setIsAtBottom] = useState(false); // flag for the rest of the app
  const {
    isPlaying,
    isMuted,
    loopState,
    PlayerEvents,
    playMedia,
    playPauseMedia,
    muteMedia,
    // stopMedia,
    SkipBackward,
    SkipForward,
    Loop,
  } = useMediaPlayer(uri);
  PlayerEvents();
  const {
    panResponder,
    panX,
    panY,
    boxHeight,
    boxWidth,
    isAtBottom,
    isBottom,
    opacity,
    listOpacity,
    videoResizeMode,
    resetAnimation,
  } = usePanResponder({
    currentUrl: uri,
    mediaControlVisible: setIsMediaControlVisible,
  });

  // reset animation values when a new video is selected
  useEffect(() => {
    console.log('url', uri);
    console.log('isAudio', isAudio);

    if (uri !== null) {
      playMedia();
      resetAnimation();
    }
    hideMediaControl();
  }, [uri]);

  const handleTap = () => {
    if (isBottom.current) {
      return;
    }
    setIsMediaControlVisible(!isMediaControlVisible);
    hideMediaControl();
  };

  const handleFullScreen = async () => {
    goFullscreen();
    setIsFullScreen(!isFullScreen);
  };

  const goFullscreen = () => {
    videoRef.current?.presentFullscreenPlayer();
  };

  const hideMediaControl = () => {
    if (timerId) {
      clearTimeout(timerId);
    }
    const id = setTimeout(() => {
      setIsMediaControlVisible(false);
    }, 4000);

    setTimerId(id);
  };

  return (
    <Animated.View
      {...panResponder.current.panHandlers}
      style={{
        width: boxWidth,
        height: boxHeight,
        transform: [{translateX: panX}, {translateY: panY}],
        position: 'absolute',
        opacity: opacity,
        zIndex: 999,
        justifyContent: 'flex-start',
        alignItems: 'flex-start',
      }}>
      <View
        {...panResponder.current.panHandlers}
        style={{width: '100%', height: '29%', minHeight: 100, zIndex: 1}}>
        <Video
          ref={videoRef}
          source={isAudio ? require('@/assets/template.mp4') : {uri: uri}}
          rate={1.0}
          volume={1.0}
          isMuted={true}
          resizeMode={videoResizeMode}
          shouldPlay={isPlaying}
          isLooping
          style={{
            width: '100%',
            height: '100%',
            minHeight: 100,
            backgroundColor: 'black',
          }}
          pointerEvents="none"
        />

        {!isBottom.current && (
          <MediaPlayerControl
            isMediaControlVisible={isMediaControlVisible}
            handleTap={handleTap}
            handleSkipBackward={SkipBackward}
            handlePlay={playPauseMedia}
            handleSkipForward={SkipForward}
            handleMute={muteMedia}
            handleLoop={Loop}
            handleFullScreen={handleFullScreen}
            isPlaying={isPlaying}
            isMuted={isMuted}
            loopState={loopState}
            isFullScreen={isFullScreen}
          />
        )}
      </View>
      {!isAtBottom && (
        <Animated.View
          style={{
            width: '100%',
            height: '71%',
            backgroundColor: 'red',
            opacity: listOpacity,
          }}>
          <View
            style={{
              width: '100%',
              height: '20%',
              backgroundColor: 'green',
              maxHeight: '20%',
            }}>
            <Text>Le nom du fichier blablabla.mp4</Text>
            <Text>Le nombre d'élément dans le dossier </Text>
            <Text>et un bouton shuffle </Text>
            <Text>Il faut retaffer l'animation je veux crever</Text>
          </View>
          <View
            style={{
              width: '100%',
              height: '20%',
              backgroundColor: 'brown',
              maxHeight: '20%',
            }}
          />
          <View
            style={{
              width: '100%',
              height: '20%',
              backgroundColor: 'yellow',
              maxHeight: '20%',
            }}
          />
          <View
            style={{
              width: '100%',
              height: '20%',
              backgroundColor: 'pink',
              maxHeight: '20%',
            }}
          />
        </Animated.View>
      )}
    </Animated.View>
  );
}
