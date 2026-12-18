import React, {ReactNode} from 'react';
import {Modal, Pressable, View} from 'react-native';
import AppText from '@/components/ui/AppText';
import {colors, radius, spacing} from '@/theme';

interface DialogProps {
  visible: boolean;
  title: string;
  message?: string;
  onClose: () => void; // back button and tap on the scrim
  children?: ReactNode; // content between the message and the actions
  actions: ReactNode; // the buttons, the main one last
}

// Centred card over a scrim. It sits in the upper part of the screen
// so that the keyboard does not cover it.
export default function Dialog({
  visible,
  title,
  message,
  onClose,
  children,
  actions,
}: DialogProps) {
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
          backgroundColor: colors.scrim,
          alignItems: 'center',
          paddingTop: '30%',
          paddingHorizontal: spacing.xl,
        }}>
        {/* a Pressable without handler keeps the taps on the card from closing it */}
        <Pressable
          style={{
            width: '100%',
            maxWidth: 400,
            padding: spacing.xl,
            gap: spacing.lg,
            borderRadius: radius.xl,
            backgroundColor: colors.surfaceRaised,
            borderWidth: 1,
            borderColor: colors.border,
          }}>
          <View style={{gap: spacing.sm}}>
            <AppText variant="title">{title}</AppText>
            {message && <AppText color="secondary">{message}</AppText>}
          </View>
          {children}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              gap: spacing.sm,
              marginTop: spacing.xs,
            }}>
            {actions}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
