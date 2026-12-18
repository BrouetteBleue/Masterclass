import React from 'react';
import {View} from 'react-native';
import AppText from '@/components/ui/AppText';
import Icon from '@/components/ui/Icon';
import {colors, radius, spacing} from '@/theme';
import {IconName} from '@/theme/icons';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  message: string;
}

// What a screen says when it has nothing to show: what is missing and how to fill it
export default function EmptyState({icon, title, message}: EmptyStateProps) {
  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: spacing.xxxl,
        paddingHorizontal: spacing.xl,
        gap: spacing.md,
      }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceRaised,
          marginBottom: spacing.sm,
        }}>
        <Icon name={icon} size={32} color={colors.textSecondary} />
      </View>
      <AppText variant="headline" align="center">
        {title}
      </AppText>
      <AppText color="secondary" align="center" style={{maxWidth: 300}}>
        {message}
      </AppText>
    </View>
  );
}
