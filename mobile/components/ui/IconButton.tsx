import React from 'react';
import {Pressable, StyleProp, ViewStyle} from 'react-native';
import Icon from '@/components/ui/Icon';
import {colors, radius, sizes} from '@/theme';
import {IconName} from '@/theme/icons';

interface IconButtonProps {
  icon: IconName;
  label: string; // read by the screen readers: an icon alone says nothing
  onPress: () => void;
  size?: number; // size of the icon
  color?: string;
  // plain: icon only. filled: on a raised circle. overlay: over a video
  variant?: 'plain' | 'filled' | 'overlay' | 'accent';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const backgrounds = {
  plain: 'transparent',
  filled: colors.surfaceRaised,
  overlay: colors.mediaOverlay,
  accent: colors.accent,
};

export default function IconButton({
  icon,
  label,
  onPress,
  size = sizes.icon,
  color,
  variant = 'plain',
  disabled = false,
  style,
}: IconButtonProps) {
  // the padding keeps the touch target at 44 pt, even for a small icon
  const padding = Math.max((sizes.touchTarget - size) / 2, variant === 'plain' ? 0 : 10);
  const iconColor =
    color ?? (variant === 'accent' ? colors.onAccent : colors.textPrimary);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled}}
      style={({pressed}) => [
        {
          padding,
          borderRadius: radius.pill,
          backgroundColor: backgrounds[variant],
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
        },
        style,
      ]}>
      <Icon name={icon} size={size} color={iconColor} />
    </Pressable>
  );
}
