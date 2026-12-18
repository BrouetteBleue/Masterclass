import React, {ReactNode} from 'react';
import {Pressable, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import AppText from '@/components/ui/AppText';
import Icon from '@/components/ui/Icon';
import {colors, radius, sizes, spacing} from '@/theme';
import {IconName} from '@/theme/icons';

export interface MenuItemProps {
  label: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean; // red: deleting, nothing else
  isLast?: boolean;
}

export const MenuItem = ({
  label,
  icon,
  onPress,
  destructive = false,
  isLast = false,
}: MenuItemProps) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    style={({pressed}) => [
      styles.item,
      !isLast && styles.separator,
      pressed && {backgroundColor: colors.surfaceHighlight},
    ]}>
    <Icon
      name={icon}
      size={sizes.iconSmall + 2}
      color={destructive ? colors.danger : colors.textSecondary}
    />
    <AppText color={destructive ? 'danger' : 'primary'} style={{flex: 1}}>
      {label}
    </AppText>
  </Pressable>
);

// Rounded block that groups menu items
export const MenuGroup = ({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) => <View style={[styles.group, style]}>{children}</View>;

const styles = StyleSheet.create({
  group: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  separator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
