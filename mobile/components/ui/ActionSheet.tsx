import React from 'react';
import {Modal, Pressable, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AppText from '@/components/ui/AppText';
import {MenuGroup, MenuItem, MenuItemProps} from '@/components/ui/Menu';
import {colors, spacing} from '@/theme';

interface ActionSheetProps {
  visible: boolean;
  title?: string;
  options: Omit<MenuItemProps, 'isLast'>[];
  onClose: () => void;
}

// List of actions that rises from the bottom of the screen, within reach of the thumb
export default function ActionSheet({
  visible,
  title,
  options,
  onClose,
}: ActionSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        accessibilityLabel="Fermer"
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: colors.scrim,
          paddingHorizontal: spacing.md,
          paddingBottom: insets.bottom + spacing.md,
          gap: spacing.sm,
        }}>
        <Pressable>
          <MenuGroup>
            {title && (
              <View style={{paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm}}>
                <AppText variant="overline" color="tertiary">
                  {title}
                </AppText>
              </View>
            )}
            {options.map((option, index) => (
              <MenuItem
                key={option.label}
                {...option}
                isLast={index === options.length - 1}
              />
            ))}
          </MenuGroup>
        </Pressable>
        <MenuGroup>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({pressed}) => ({
              minHeight: 52,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pressed ? colors.surfaceHighlight : undefined,
            })}>
            <AppText variant="bodyStrong">Annuler</AppText>
          </Pressable>
        </MenuGroup>
      </Pressable>
    </Modal>
  );
}
