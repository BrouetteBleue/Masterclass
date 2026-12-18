import React from 'react';
import {StyleSheet, View, TouchableWithoutFeedback} from 'react-native';
import IconButton from '@/components/ui/IconButton';
import {colors, spacing} from '@/theme';

interface MediaPlayerControlProps {
  isMediaControlVisible: boolean;
  handleTap: () => void;
  handleSkipBackward: () => void;
  handlePlay: () => void;
  handleSkipForward: () => void;
  handleMute: () => void;
  handleLoop: () => void;
  handleFullScreen: () => void;
  loopState: LoopState;
  isFullScreen: boolean;
  isMuted: boolean;
  isPlaying: boolean;
}

export enum LoopState {
  NoLoop = 0,
  Loop1 = 1,
  Loop2 = 2,
}

const MediaPlayerControl: React.FC<MediaPlayerControlProps> = ({
  isMediaControlVisible,
  handleTap,
  handleSkipBackward,
  handlePlay,
  handleSkipForward,
  handleMute,
  handleLoop,
  handleFullScreen,
  loopState,
  isFullScreen,
  isMuted,
  isPlaying,
}) => {
  return (
    <TouchableWithoutFeedback onPress={handleTap}>
      <View style={StyleSheet.absoluteFill}>
        {isMediaControlVisible && (
          <View style={styles.overlay}>
            <View style={styles.mainControls}>
              <IconButton
                icon="skipPrevious"
                label="Précédent"
                onPress={handleSkipBackward}
                size={36}
                color={colors.white}
              />
              {/* the main action of the player: the accent colour */}
              <IconButton
                icon={isPlaying ? 'pause' : 'play'}
                label={isPlaying ? 'Pause' : 'Lecture'}
                onPress={handlePlay}
                variant="accent"
                size={36}
                style={{padding: spacing.md + 2}}
              />
              <IconButton
                icon="skipNext"
                label="Suivant"
                onPress={handleSkipForward}
                size={36}
                color={colors.white}
              />
            </View>

            <View style={styles.secondaryControls}>
              <IconButton
                icon={isMuted ? 'volumeOff' : 'volumeUp'}
                label={isMuted ? 'Remettre le son' : 'Couper le son'}
                onPress={handleMute}
                size={22}
                color={colors.white}
              />
              {/* an active option is drawn in the accent colour */}
              <IconButton
                icon={loopState === LoopState.Loop2 ? 'repeatOne' : 'repeat'}
                label="Lecture en boucle"
                onPress={handleLoop}
                size={22}
                color={
                  loopState === LoopState.NoLoop ? colors.white : colors.accent
                }
              />
              {/* FullScreen pour l'instant on utilise le fullScreen natif, donc
                  l'icône de sortie n'est pas encore affichée (mais elle est prête) */}
              <IconButton
                icon={isFullScreen ? 'fullscreenExit' : 'fullscreen'}
                label="Plein écran"
                onPress={handleFullScreen}
                size={24}
                color={isFullScreen ? colors.accent : colors.white}
              />
            </View>
          </View>
        )}
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.mediaOverlay,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
  },
  secondaryControls: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});

export default MediaPlayerControl;
