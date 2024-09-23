import {
  View,
  Animated,
  Text,
  ScrollView,
  Image,
  FlatList,
  Dimensions,
  Pressable,
} from 'react-native';
import React, {useState, useEffect, useRef} from 'react';
import {Video, ResizeMode} from 'expo-av';
import MediaPlayerControl from '@/components/MediaPlayerControl';
import {useMediaPlayer} from '@/hooks/useMediaPlayer';
import {usePanResponder} from '@/hooks/usePanResponder';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {getFilePath} from '@/utils/utils';
import * as FileSystem from 'expo-file-system';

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
  const windowHeight = Dimensions.get('window').height;
  const [timerId, setTimerId] = useState<any>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const {data} = useCurrentUrl();
  const [cleanedData, setCleanedData] = useState<FileType[]>([]);
  const [filePath, setFilePath] = useState('');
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
    backgroundOpacity,
    videoResizeMode,
    resetAnimation,
  } = usePanResponder({
    currentUrl: uri,
    mediaControlVisible: setIsMediaControlVisible,
  });
  const {setCurrentUrl} = useCurrentUrl();

  // reset animation values when a new video is selected
  useEffect(() => {
    console.log('url', uri);
    console.log('isAudio', isAudio);
    setFilePath(getFilePath(uri));
    if (data) {
      console.log(
        'data',
        data.filter((item: any) => item.extension !== undefined) as FileType[],
      );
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

  const setMedia = (file: string, id: number) => {
    console.log('file', file);
    setCurrentUrl(file, id, false);
  };

  return (
    // TODO : Ralentir le changement d'opacité pour le fond noir
    <>
      <Animated.View
        style={{
          backgroundColor: 'black',
          flex: 1,
          width: 500,
          height: windowHeight,
          position: 'absolute',
          opacity: backgroundOpacity,
        }}
      />
      <Animated.View
        style={{
          // width: boxWidth,
          height: '100%',
          minHeight: '100%',
          flex: 1,
          transform: [{translateX: panX}, {translateY: panY}],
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
              width: '100%',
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
              // height: '100%',
              flex: 1,
              backgroundColor: 'white',
              opacity: listOpacity,
              height: windowHeight * 0.72,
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
              <Text>nombre d'éléments dans la playlist</Text>
            </View>
            <FlatList
              data={cleanedData}
              renderItem={({item}) => (
                <Pressable
                  style={{
                    width: '100%',
                    height: 80,
                    padding: 10,
                    backgroundColor: 'gray',
                    flexDirection: 'row',
                  }}
                  onPress={() => {
                    setMedia(item.folder_path + item.name, item.id);
                  }}>
                  <Image
                    source={
                      item.thumbnail
                        ? {uri: item.thumbnail}
                        : require('@/assets/music.png')
                    }
                    style={{width: 60, height: 40}}
                  />
                  <View style={{flexDirection: 'column', marginLeft: 10}}>
                    <Text style={{color: 'white'}}>{item.name}</Text>
                    <Text>{filePath}</Text>
                  </View>
                </Pressable>
              )}
              keyExtractor={item => item.id.toString()}
              style={{flex: 1}}
              contentContainerStyle={{flexGrow: 1}}></FlatList>
          </Animated.View>
        )}
      </Animated.View>
    </>
  );
}
