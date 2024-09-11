import {View, Animated, Text, ScrollView} from 'react-native';
import React, {useState, useEffect, useRef} from 'react';
import {Video, ResizeMode} from 'expo-av';
import MediaPlayerControl from '@/components/MediaPlayerControl';
import {useMediaPlayer} from '@/hooks/useMediaPlayer';
import {usePanResponder} from '@/hooks/usePanResponder';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';

interface MediaPlayerProps {
  uri: string;
  id: number;
  isAudio: boolean;
}

export default function MediaPlayer({uri, id, isAudio}: MediaPlayerProps) {
  const [mediaFiles, setMediaFiles] = useState([]);
  // const [data, setData] = useState([]);
  const videoRef = useRef<Video>(null);
  const [isMediaControlVisible, setIsMediaControlVisible] = useState(true);
  const [timerId, setTimerId] = useState<any>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const {data} = useCurrentUrl();
  const [cleanedData, setCleanedData] = useState<FileType[]>([]);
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
    if (data) {
      setCleanedData(
        data.filter((item: any) => item.extension !== undefined) as FileType[],
      );
    }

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
      style={{
        width: 411,
        // height: boxHeight,
        transform: [{translateX: panX}, {translateY: panY}],
        position: 'absolute',
        opacity: opacity,
        zIndex: 999,
        justifyContent: 'flex-start',
        alignItems: 'flex-start',
      }}>
      <Animated.View
        {...panResponder.current.panHandlers}
        style={{
          width: boxWidth,
          height: boxHeight,
          minHeight: 90,
          // maxWidth: boxWidth,
          maxHeight: 232,
          zIndex: 1,
        }}>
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
            // width: '100%',
            height: '100%',
            minHeight: 90,
            backgroundColor: 'black',
            aspectRatio: 16 / 9,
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
      </Animated.View>
      {!isAtBottom && (
        <Animated.View
          style={{
            width: '100%',
            // height: '71%',
            backgroundColor: 'red',
            opacity: listOpacity,
          }}>
          <View
            style={{
              width: '100%',
              height: 100,
              backgroundColor: 'green',
              maxHeight: '20%',
            }}>
            <Text>Le nom du fichier blablabla.mp4</Text>
            <Text>Le nombre d'élément dans le dossier </Text>
            <Text>et un bouton shuffle </Text>
            <Text>Il faut retaffer l'animation je veux crever</Text>
          </View>
          <ScrollView style={{height: 2000}}>
            {cleanedData.map((item: FileType) => {
              const key = `file-${item.id}`;
              return (
                <React.Fragment key={key}>
                  <View
                    style={{
                      width: '100%',
                      height: 100,
                      backgroundColor: 'darkblue',
                      maxHeight: '20%',
                    }}>
                    <Text style={{color: 'white'}}>
                      Le nom du fichier {item.name}
                    </Text>
                    <Text>Le nombre d'élément dans le dossier </Text>
                    <Text>et un bouton shuffle </Text>
                    <Text>Il faut retaffer l'animation je veux crever</Text>
                  </View>
                </React.Fragment>
              );
            })}
          </ScrollView>
        </Animated.View>
      )}
    </Animated.View>
  );
}
