import {View, Animated, BackHandler, StyleSheet} from 'react-native';
import React, {useState, useEffect, useRef} from 'react';
import {VideoView, useVideoPlayer} from 'expo-video';
import MediaPlayerControl from '@/components/MediaPlayerControl';
import PlayerPlaylist from '@/components/PlayerPlaylist';
import {useMediaPlayer} from '@/hooks/useMediaPlayer';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {usePanResponder} from '@/hooks/usePanResponder';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {isMediaFile} from '@/utils/documents';
import {getFilePath, getFileUri, isAudioFile, isFile} from '@/utils/utils';
import {colors, shadows} from '@/theme';

interface MediaPlayerProps {
  uri: string;
  id: number;
  isAudio: boolean;
}

export default function MediaPlayer({uri, id, isAudio}: MediaPlayerProps) {
  const videoRef = useRef<VideoView>(null);
  const [isMediaControlVisible, setIsMediaControlVisible] = useState(true);
  const insets = useSafeAreaInsets();
  const [timerId, setTimerId] = useState<any>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const {data, setCurrentUrl} = useCurrentUrl();
  // the queue of the player: the sounds and videos of the folder
  const files = data.filter(
    (item): item is FileType => isFile(item) && isMediaFile(item.extension),
  );
  const title = uri.split('/').pop() ?? '';
  const currentName =
    files.find(file => file.id === id)?.name ?? title.replace(/\.[^.]+$/, '');
  const folderName =
    getFilePath(uri).split('/').filter(Boolean).pop() ?? 'Bibliothèque';
  const {
    player,
    isPlaying,
    isMuted,
    loopState,
    playPauseMedia,
    muteMedia,
    SkipBackward,
    SkipForward,
    Loop,
  } = useMediaPlayer(uri, title);
  // animation displayed while an audio file is playing
  const audioVisual = useVideoPlayer(
    isAudio ? require('@/assets/template.mp4') : null,
    visual => {
      visual.muted = true;
      visual.loop = true;
      visual.audioMixingMode = 'mixWithOthers';
    },
  );
  const {
    panResponder,
    panX,
    panY,
    boxHeight,
    boxWidth,
    boxRadius,
    isAtBottom,
    isBottom,
    opacity,
    listOpacity,
    backgroundOpacity,
    videoResizeMode,
    resetAnimation,
    minimise,
  } = usePanResponder({
    mediaControlVisible: setIsMediaControlVisible,
  });

  // reset animation values when a new video is selected
  useEffect(() => {
    resetAnimation();
    hideMediaControl();
  }, [uri]);

  // the Android back button minimises the player before changing the screen
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (isBottom.current) {
          return false;
        }
        minimise();
        return true;
      },
    );
    return () => subscription.remove();
  });

  useEffect(() => {
    if (isPlaying) {
      audioVisual.play();
    } else {
      audioVisual.pause();
    }
  }, [audioVisual, isPlaying]);

  const handleTap = () => {
    if (isBottom.current) {
      return;
    }
    setIsMediaControlVisible(!isMediaControlVisible);
    hideMediaControl();
  };

  const handleFullScreen = () => {
    videoRef.current?.enterFullscreen();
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

  const setMedia = (file: FileType) => {
    setCurrentUrl(getFileUri(file), file.id, isAudioFile(file.extension));
  };

  return (
    // TODO : Ralentir le changement d'opacité pour le fond noir
    <>
      <Animated.View
        pointerEvents={isAtBottom ? 'none' : 'auto'}
        style={{
          backgroundColor: 'black',
          position: 'absolute',
          top: insets.top,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: backgroundOpacity,
        }}
      />
      <Animated.View
        pointerEvents="box-none"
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
            zIndex: 1,
            borderRadius: boxRadius,
            overflow: 'hidden',
            backgroundColor: 'black',
            boxShadow: isAtBottom ? shadows.raised : undefined,
          }}>
          <VideoView
            ref={videoRef}
            player={isAudio ? audioVisual : player}
            contentFit={videoResizeMode}
            nativeControls={false}
            surfaceType="textureView"
            onFullscreenEnter={() => setIsFullScreen(true)}
            onFullscreenExit={() => setIsFullScreen(false)}
            style={{
              width: '100%',
              height: '100%',
              backgroundColor: 'black',
            }}
            pointerEvents="none"
          />

          {/* VideoView emits its own touch events, which cancel the gestures of
              the pan responder: never let it be touched directly */}
          <View style={StyleSheet.absoluteFill} collapsable={false} />

          {!isAtBottom && (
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
              flex: 1,
              backgroundColor: colors.background,
              opacity: listOpacity,
            }}>
            <PlayerPlaylist
              title={currentName}
              folderName={folderName}
              files={files}
              currentId={id}
              onSelect={setMedia}
            />
          </Animated.View>
        )}
      </Animated.View>
    </>
  );
}
