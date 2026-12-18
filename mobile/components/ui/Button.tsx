import React from 'react';
import {ActivityIndicator, Pressable, StyleProp, View, ViewStyle} from 'react-native';
import AppText, {TextColor} from '@/components/ui/AppText';
import Icon from '@/components/ui/Icon';
import {colors, radius, sizes, spacing} from '@/theme';
import {IconName} from '@/theme/icons';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const variants: Record<
  ButtonVariant,
  {background: string; pressed: string; text: TextColor; icon: string}
> = {
  // one primary button per screen: the action the user came for
  primary: {
    background: colors.accent,
    pressed: colors.accentPressed,
    text: 'onAccent',
    icon: colors.onAccent,
  },
  secondary: {
    background: colors.surfaceHighlight,
    pressed: colors.border,
    text: 'primary',
    icon: colors.textPrimary,
  },
  ghost: {
    background: 'transparent',
    pressed: colors.surfaceHighlight,
    text: 'secondary',
    icon: colors.textSecondary,
  },
  danger: {
    background: colors.dangerSoft,
    pressed: 'rgba(255, 90, 103, 0.24)',
    text: 'danger',
    icon: colors.danger,
  },
};

export default function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const look = variants[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{disabled: isDisabled, busy: loading}}
      style={({pressed}) => [
        {
          height: sizes.buttonHeight,
          paddingHorizontal: spacing.xl,
          borderRadius: radius.pill,
          backgroundColor: pressed ? look.pressed : look.background,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={look.icon} />
      ) : (
        <View style={{flexDirection: 'row', alignItems: 'center', gap: spacing.sm}}>
          {icon && <Icon name={icon} size={sizes.iconSmall} color={look.icon} />}
          <AppText variant="bodyStrong" color={look.text} numberOfLines={1}>
            {title}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}
