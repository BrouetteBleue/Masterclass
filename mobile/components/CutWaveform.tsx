// The cut of an effect: the waveform of the sound and two handles for its
// start and its end. The part left out is dimmed. A drag moves the handle
// closest to the finger.
import React, {memo, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Svg, {Rect} from 'react-native-svg';
import AppText from '@/components/ui/AppText';
import {Waveform} from '@/hooks/useWaveform';
import {colors, radius, spacing} from '@/theme';

const HEIGHT = 64;
const HANDLE_WIDTH = 4;
const MIN_LENGTH = 1; // seconds, as on the server
const STEP = 0.1; // seconds

// 83.4 -> "1:23,4"
const formatTime = (seconds: number) => {
  const tenths = Math.round(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = (tenths % 600) / 10;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0').replace('.', ',')}`;
};

const Bars = memo(function Bars({
  levels,
  width,
}: {
  levels: number[];
  width: number;
}) {
  const slot = width / levels.length;
  return (
    <Svg width={width} height={HEIGHT}>
      {levels.map((level, index) => {
        const height = Math.max(2, level * HEIGHT * 0.9);
        return (
          <Rect
            key={index}
            x={index * slot + slot * 0.2}
            y={(HEIGHT - height) / 2}
            width={slot * 0.6}
            height={height}
            rx={slot * 0.3}
            fill={colors.textSecondary}
          />
        );
      })}
    </Svg>
  );
});

type CutWaveformProps = {
  waveform: Waveform | null;
  isLoading: boolean;
  start: number;
  end: number; // 0: up to the end
  onChange: (start: number, end: number) => void;
};

export default function CutWaveform({
  waveform,
  isLoading,
  start,
  end,
  onChange,
}: CutWaveformProps) {
  const [width, setWidth] = useState(0);
  const duration = waveform?.duration ?? 0;
  const endTime = end > start && end < duration ? end : duration;

  // the latest values, for the gesture made once
  const latest = useRef({width, duration, start, endTime, onChange});
  latest.current = {width, duration, start, endTime, onChange};
  const drag = useRef<{handle: 'start' | 'end'; fromX: number} | null>(null);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false, // not to the scroll
        onPanResponderGrant: event => {
          const now = latest.current;
          if (now.duration <= 0 || now.width <= 0) {
            return;
          }
          const x = event.nativeEvent.locationX;
          const startX = (now.start / now.duration) * now.width;
          const endX = (now.endTime / now.duration) * now.width;
          drag.current = {
            handle:
              Math.abs(x - startX) <= Math.abs(x - endX) ? 'start' : 'end',
            fromX: x,
          };
        },
        onPanResponderMove: (_, gesture) => {
          const now = latest.current;
          if (!drag.current || now.duration <= 0) {
            return;
          }
          const x = drag.current.fromX + gesture.dx;
          const time =
            Math.round(
              ((Math.min(Math.max(x, 0), now.width) / now.width) *
                now.duration) /
                STEP,
            ) * STEP;
          if (drag.current.handle === 'start') {
            const next = Math.min(time, now.endTime - MIN_LENGTH);
            now.onChange(
              Number(Math.max(0, next).toFixed(1)),
              now.endTime >= now.duration ? 0 : now.endTime,
            );
          } else {
            const next = Math.max(time, now.start + MIN_LENGTH);
            // at the very end: "up to the end", whatever the exact duration
            now.onChange(
              now.start,
              next >= now.duration - STEP ? 0 : Number(next.toFixed(1)),
            );
          }
        },
        onPanResponderRelease: () => {
          drag.current = null;
        },
        onPanResponderTerminate: () => {
          drag.current = null;
        },
      }),
    [],
  );

  if (!waveform) {
    return (
      <View style={[styles.box, styles.center]}>
        {isLoading ? (
          <ActivityIndicator color={colors.textSecondary} />
        ) : (
          <AppText variant="caption" color="tertiary">
            La forme d’onde n’est pas disponible pour ce fichier.
          </AppText>
        )}
      </View>
    );
  }

  const startX = width > 0 ? (start / duration) * width : 0;
  const endX = width > 0 ? (endTime / duration) * width : width;
  const isWhole = start === 0 && endTime >= duration;

  return (
    <View style={{gap: spacing.xs}}>
      <View
        style={styles.box}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityLabel={`Passage de ${formatTime(start)} à ${formatTime(endTime)}`}
        {...responder.panHandlers}>
        {width > 0 && <Bars levels={waveform.levels} width={width} />}
        <View
          pointerEvents="none"
          style={[styles.dim, {left: 0, width: startX}]}
        />
        <View
          pointerEvents="none"
          style={[styles.dim, {left: endX, right: 0}]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.selection,
            {left: startX, width: Math.max(0, endX - startX)},
          ]}
        />
        <View
          pointerEvents="none"
          style={[styles.handle, {left: startX - HANDLE_WIDTH / 2}]}
        />
        <View
          pointerEvents="none"
          style={[styles.handle, {left: endX - HANDLE_WIDTH / 2}]}
        />
      </View>
      <View style={styles.times}>
        <AppText variant="caption" color="secondary">
          {formatTime(start)}
        </AppText>
        <AppText variant="caption" color="tertiary">
          {isWhole ? 'Tout le morceau' : `Durée ${formatTime(endTime - start)}`}
        </AppText>
        <AppText variant="caption" color="secondary">
          {formatTime(endTime)}
        </AppText>
      </View>
      {!isWhole && (
        <Pressable
          onPress={() => onChange(0, 0)}
          accessibilityRole="button"
          hitSlop={8}
          style={({pressed}) => [styles.reset, pressed && {opacity: 0.6}]}>
          <AppText variant="label" color="accent">
            Garder tout le morceau
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    height: HEIGHT,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHighlight,
    overflow: 'hidden',
  },
  center: {alignItems: 'center', justifyContent: 'center'},
  dim: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(13, 14, 18, 0.7)',
  },
  selection: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  handle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: HANDLE_WIDTH,
    borderRadius: HANDLE_WIDTH / 2,
    backgroundColor: colors.accent,
  },
  times: {flexDirection: 'row', justifyContent: 'space-between'},
  reset: {alignSelf: 'flex-start'},
});
