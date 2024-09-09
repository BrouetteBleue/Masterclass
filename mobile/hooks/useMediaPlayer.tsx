import {useState, useEffect} from 'react';
import TrackPlayer, {
  State,
  usePlaybackState,
  useTrackPlayerEvents,
  Event,
} from 'react-native-track-player';
import {LoopState} from '@/components/MediaPlayerControl';

export const useMediaPlayer = (uri: string) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const playbackState = usePlaybackState();
  const [loopState, setLoopState] = useState<LoopState>(LoopState.NoLoop);

  useEffect(() => {
    if (playbackState.state === State.Ready) {
      setIsPlaying(true);
    }
  }, [playbackState]);

  const PlayerEvents = () => {
    useTrackPlayerEvents(
      [Event.RemotePlay, Event.RemotePause, Event.RemoteStop, Event.RemoteSeek],
      async event => {
        if (event.type === Event.RemotePlay) {
          playPauseMedia();
        } else if (event.type === Event.RemotePause) {
          playPauseMedia();
        } else if (event.type === Event.RemoteStop) {
          stopMedia();
        } else if (event.type === Event.RemoteSeek) {
          await TrackPlayer.seekTo(event.position);
        }
      },
    );
  };

  const playMedia = async () => {
    await TrackPlayer.reset();
    await TrackPlayer.add({
      id: 'trackId',
      url: uri,
      title: 'Media Audio',
      artist: 'Unknown',
    });
    await TrackPlayer.play();
  };

  const playPauseMedia = async () => {
    if (isPlaying) {
      await TrackPlayer.pause();
    } else {
      await TrackPlayer.play();
    }
    setIsPlaying(!isPlaying);
  };
  const stopMedia = async () => {
    await TrackPlayer.stop();
    setIsPlaying(false);
  };

  const muteMedia = () => {
    TrackPlayer.setVolume(isMuted ? 1 : 0);
    setIsMuted(!isMuted);
  };

  const SkipBackward = async () => {
    console.log('skip');
  };

  const SkipForward = async () => {
    console.log('skip');
  };

  const Loop = async () => {
    console.log('loop');
    if (loopState === 2) {
      setLoopState(0);
      return;
    }
    setLoopState(loopState + 1);
  };

  return {
    isPlaying,
    isMuted,
    loopState,
    PlayerEvents,
    playMedia,
    playPauseMedia,
    stopMedia,
    muteMedia,
    SkipBackward,
    SkipForward,
    Loop,
  };
};
