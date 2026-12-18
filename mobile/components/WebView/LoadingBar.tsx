import React, {useEffect, useRef} from 'react';
import {Animated, View} from 'react-native';
import {colors, motion} from '@/theme';

interface LoadingBarProps {
  progress: number | null; // 0 to 1 while a page loads, null when nothing loads
}

const HEIGHT = 3;

// Thin accent line under the address bar: it fills while the page loads,
// then fades out
export default function LoadingBar({progress}: LoadingBarProps) {
  const width = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    width.stopAnimation();
    opacity.stopAnimation();

    if (progress === null) {
      opacity.setValue(0);
      return;
    }
    if (progress < 1) {
      if (progress === 0) {
        width.setValue(0); // a new page: start again from the left
      }
      opacity.setValue(1);
      Animated.timing(width, {
        toValue: Math.max(progress, 0.08), // always show that something happens
        duration: motion.fast,
        useNativeDriver: false,
      }).start();
      return;
    }
    Animated.sequence([
      Animated.timing(width, {
        toValue: 1,
        duration: motion.fast,
        useNativeDriver: false,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: motion.normal,
        delay: 100,
        useNativeDriver: false,
      }),
    ]).start();
  }, [progress, width, opacity]);

  const isLoading = progress !== null && progress < 1;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Chargement de la page"
      accessibilityValue={
        isLoading
          ? {min: 0, max: 100, now: Math.round(progress * 100)}
          : undefined
      }
      style={{height: HEIGHT}}>
      <Animated.View
        style={{
          height: HEIGHT,
          borderRadius: HEIGHT,
          backgroundColor: colors.accent,
          opacity,
          width: width.interpolate({
            inputRange: [0, 1],
            outputRange: ['0%', '100%'],
          }),
        }}
      />
    </View>
  );
}
