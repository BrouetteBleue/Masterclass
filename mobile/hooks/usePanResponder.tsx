import {useMemo, useRef, useState} from 'react';
import {Animated, Easing, PanResponder} from 'react-native';
import type {VideoContentFit} from 'expo-video';
import {EventRegister} from 'react-native-event-listeners';
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

const TAB_BAR_HEIGHT = 49; // default height of the bottom tabs, without the safe area
const VIDEO_RATIO = 16 / 9;
const MARGIN = 10; // space around the reduced player
const MINI_RADIUS = 12; // rounded corners of the reduced player
const DURATION = 250;

const TAP_DISTANCE = 10; // below this distance the gesture is a tap
const FLICK_SPEED = 0.5; // above this speed (dp/ms) the direction is enough, whatever the distance
const SPEED_WINDOW = 100; // the speed is measured on the last milliseconds of the gesture
const SWITCH_RATIO = 0.25; // part of the way to go before the player opens, reduces or closes

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

interface PanResponderProps {
  mediaControlVisible: (value: boolean) => void;
}

// Sizes and positions of the player, computed from the space really available
const usePlayerLayout = () => {
  const frame = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const width = frame.width - insets.left - insets.right;
  const height = frame.height - insets.top - insets.bottom;

  return useMemo(() => {
    // on wide screens (tablet, landscape) the list keeps half of the height
    const naturalHeight = width / VIDEO_RATIO;
    const videoHeight = Math.min(naturalHeight, height / 2);

    const miniWidth = clamp(Math.min(width, height) * 0.3, 160, 260);
    const miniHeight = miniWidth / VIDEO_RATIO;
    const miniY = Math.max(height - TAB_BAR_HEIGHT - miniHeight - MARGIN, 1);

    return {
      screenWidth: frame.width,
      width,
      videoHeight,
      miniWidth,
      miniHeight,
      miniX: width - miniWidth - MARGIN,
      miniY,
      // distance between the centers of the two positions: the player stays
      // under the finger on every screen
      travel: Math.max(miniY + (miniHeight - videoHeight) / 2, 1),
    };
  }, [frame.width, width, height]);
};

// height kept at the bottom of the screens by the reduced player, tab bar
// excluded: what floats above it (the download proposal) goes higher
export const useMiniPlayerSpace = () => {
  const {miniHeight} = usePlayerLayout();
  return miniHeight + MARGIN;
};

export const usePanResponder = ({mediaControlVisible}: PanResponderProps) => {
  const layout = usePlayerLayout();
  const layoutRef = useRef(layout); // the pan responder is created only once
  layoutRef.current = layout;

  // 0: player open at the top, 1: player reduced at the bottom.
  // Everything vertical is derived from this value.
  const progress = useRef(new Animated.Value(0)).current;
  const swipeX = useRef(new Animated.Value(0)).current; // horizontal move of the reduced player
  const opacity = useRef(new Animated.Value(1)).current;

  const [isAtBottom, setIsAtBottom] = useState(false);
  const isBottom = useRef(false); // same as isAtBottom, but known before the end of the animation

  const startProgress = useRef(0);
  // distance covered before the pan responder takes the gesture: React Native
  // restarts dx and dy from 0 at that moment
  const missed = useRef({dx: 0, dy: 0});
  // last positions of the finger. vx and vy of React Native only compare the last
  // two, and Android can make the very last one go backwards
  const samples = useRef<{time: number; dx: number; dy: number}[]>([]);
  const lockedDirection = useRef<'vertical' | 'horizontal' | null>(null);

  const animatedStyles = useMemo(() => {
    const between = (open: number, reduced: number) =>
      progress.interpolate({
        inputRange: [0, 1],
        outputRange: [open, reduced],
        extrapolate: 'clamp',
      });

    return {
      panX: Animated.add(between(0, layout.miniX), swipeX),
      panY: between(0, layout.miniY),
      boxHeight: between(layout.videoHeight, layout.miniHeight),
      boxWidth: between(layout.width, layout.miniWidth),
      boxRadius: between(0, MINI_RADIUS),
      backgroundOpacity: between(0.8, 0),
      listOpacity: progress.interpolate({
        inputRange: [0, 0.7],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    };
  }, [layout, progress, swipeX]);

  // open: the whole picture, with bars for a vertical video (a Short) or on a
  // wide screen; small: filled, cropped if needed
  const videoResizeMode: VideoContentFit = isAtBottom ? 'cover' : 'contain';

  const resetAnimation = () => {
    progress.stopAnimation();
    progress.setValue(0);
    swipeX.setValue(0);
    opacity.setValue(1);
    isBottom.current = false;
    setIsAtBottom(false);
  };

  const moveTo = (position: 'top' | 'bottom') => {
    const toBottom = position === 'bottom';
    isBottom.current = toBottom;
    if (!toBottom) {
      setIsAtBottom(false);
    }

    Animated.parallel(
      [
        {value: progress, toValue: toBottom ? 1 : 0},
        {value: swipeX, toValue: 0},
        {value: opacity, toValue: 1},
      ].map(({value, toValue}) =>
        Animated.timing(value, {
          toValue,
          duration: DURATION,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ),
    ).start(({finished}) => {
      // not finished: the user caught the player during the animation
      if (finished && toBottom) {
        setIsAtBottom(true);
      }
    });
  };

  // send the player to the bottom without a gesture
  const minimise = () => moveTo('bottom');

  // move the reduced player out of the screen, then unmount it, which stops the media
  const close = (side: 1 | -1) => {
    Animated.parallel([
      Animated.timing(swipeX, {
        toValue: side * layoutRef.current.screenWidth,
        duration: DURATION,
        useNativeDriver: false,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: DURATION,
        useNativeDriver: false,
      }),
    ]).start(() => EventRegister.emit('closeMediaPlayer', true));
  };

  const getSpeed = (time: number, dx: number, dy: number) => {
    const first = samples.current.find(
      sample => time - sample.time <= SPEED_WINDOW,
    );
    if (!first) {
      return {vx: 0, vy: 0}; // the finger stopped before leaving the screen
    }
    const duration = Math.max(time - first.time, 16);
    return {vx: (dx - first.dx) / duration, vy: (dy - first.dy) / duration};
  };

  const progressFor = (dy: number) =>
    clamp(startProgress.current + dy / layoutRef.current.travel, 0, 1);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => {
        missed.current = {dx: 0, dy: 0};
        mediaControlVisible(false);
        return true;
      },
      // let the buttons of the player receive the taps that are not perfectly still
      onMoveShouldSetPanResponder: (_, {dx, dy}) => {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < TAP_DISTANCE) {
          return false;
        }
        missed.current = {dx, dy};
        mediaControlVisible(false);
        return true;
      },
      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: ({nativeEvent}) => {
        samples.current = [{time: nativeEvent.timestamp, ...missed.current}];
        lockedDirection.current = null;
        startProgress.current = isBottom.current ? 1 : 0;
        // the player can be caught during its animation
        progress.stopAnimation(value => {
          startProgress.current = value;
        });
      },

      onPanResponderMove: ({nativeEvent}, gesture) => {
        const dx = gesture.dx + missed.current.dx;
        const dy = gesture.dy + missed.current.dy;
        samples.current = [
          ...samples.current.slice(-20),
          {time: nativeEvent.timestamp, dx, dy},
        ];
        if (!lockedDirection.current) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) < TAP_DISTANCE) {
            return;
          }
          // only the reduced player can move horizontally
          const isHorizontal = isBottom.current && Math.abs(dx) >= Math.abs(dy);
          lockedDirection.current = isHorizontal ? 'horizontal' : 'vertical';
          if (!isHorizontal) {
            setIsAtBottom(false); // displays the list again
          }
        }

        if (lockedDirection.current === 'horizontal') {
          swipeX.setValue(dx);
          opacity.setValue(
            clamp(1 - Math.abs(dx) / layoutRef.current.width, 0, 1),
          );
        } else {
          progress.setValue(progressFor(dy));
        }
      },

      onPanResponderRelease: ({nativeEvent}, gesture) => {
        const dx = gesture.dx + missed.current.dx;
        const dy = gesture.dy + missed.current.dy;
        const {vx, vy} = getSpeed(nativeEvent.timestamp, dx, dy);
        // tap: opens the reduced player
        if (!lockedDirection.current) {
          moveTo('top');
          return;
        }

        if (lockedDirection.current === 'horizontal') {
          const isFlick = Math.abs(vx) > FLICK_SPEED && vx * dx > 0;
          const isFar = Math.abs(dx) > layoutRef.current.width * SWITCH_RATIO;
          if (isFlick || isFar) {
            close(dx > 0 ? 1 : -1);
          } else {
            moveTo('bottom');
          }
          return;
        }

        if (Math.abs(vy) > FLICK_SPEED) {
          moveTo(vy > 0 ? 'bottom' : 'top');
          return;
        }
        const limit = isBottom.current ? 1 - SWITCH_RATIO : SWITCH_RATIO;
        moveTo(progressFor(dy) > limit ? 'bottom' : 'top');
      },

      // the system took the gesture: go back to the previous position
      onPanResponderTerminate: () => {
        moveTo(isBottom.current ? 'bottom' : 'top');
      },
    }),
  );

  return {
    ...animatedStyles,
    panResponder,
    isAtBottom,
    isBottom,
    opacity,
    videoResizeMode,
    resetAnimation,
    minimise,
  };
};
