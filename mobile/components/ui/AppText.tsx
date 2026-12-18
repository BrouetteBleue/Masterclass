import React from 'react';
import {Text, TextProps} from 'react-native';
import {colors, typography, TypographyVariant} from '@/theme';

const textColors = {
  primary: colors.textPrimary,
  secondary: colors.textSecondary,
  tertiary: colors.textTertiary,
  accent: colors.accent,
  audio: colors.audio,
  danger: colors.danger,
  onAccent: colors.onAccent,
  white: colors.white,
} as const;

export type TextColor = keyof typeof textColors;

interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: TextColor;
  align?: 'left' | 'center' | 'right';
}

// The only Text of the app: a size of the type scale and a colour of the palette
export default function AppText({
  variant = 'body',
  color = 'primary',
  align,
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        typography[variant],
        {color: textColors[color]},
        align && {textAlign: align},
        style,
      ]}
    />
  );
}
