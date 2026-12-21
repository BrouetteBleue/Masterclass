import {useEffect, useState} from 'react';
import {useEvent} from 'expo';
import {useVideoPlayer} from 'expo-video';
import {EventRegister} from 'react-native-event-listeners';
import {LoopState} from '@/components/MediaPlayerControl';

// Plays audio files as well as videos. The player is created for the given uri
// and released when the uri changes or when the component unmounts.
export const useMediaPlayer = (uri: string, title: string) => {
  const [isMuted, setIsMuted] = useState(false);
  const [loopState, setLoopState] = useState<LoopState>(LoopState.NoLoop);

  const player = useVideoPlayer({uri, metadata: {title}}, newPlayer => {
    newPlayer.staysActiveInBackground = true;
    newPlayer.showNowPlayingNotification = true;
    newPlayer.muted = isMuted;
    newPlayer.loop = loopState === LoopState.Loop2;
    newPlayer.play();
  });
  const {isPlaying} = useEvent(player, 'playingChange', {
    isPlaying: player.playing,
  });

  // another sound starts in the app (the preview of an effect)
  useEffect(() => {
    const listener = EventRegister.addEventListener('pauseMedia', () =>
      player.pause(),
    );
    return () => {
      if (typeof listener === 'string') {
        EventRegister.removeEventListener(listener);
      }
    };
  }, [player]);

  useEffect(() => {
    player.muted = isMuted;
    player.loop = loopState === LoopState.Loop2;
  }, [player, isMuted, loopState]);

  const playPauseMedia = () => {
    if (isPlaying) {
      player.pause();
    } else if (player.duration > 0 && player.currentTime >= player.duration) {
      player.replay();
    } else {
      player.play();
    }
  };

  const muteMedia = () => setIsMuted(!isMuted);

  const SkipBackward = () => {
    console.log('skip');
  };

  const SkipForward = () => {
    console.log('skip');
  };

  const Loop = () => {
    setLoopState(loopState === LoopState.Loop2 ? 0 : loopState + 1);
  };

  return {
    player,
    isPlaying,
    isMuted,
    loopState,
    playPauseMedia,
    muteMedia,
    SkipBackward,
    SkipForward,
    Loop,
  };
};
