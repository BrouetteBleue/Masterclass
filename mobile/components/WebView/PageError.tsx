import React from 'react';
import {StyleSheet, View} from 'react-native';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import {colors, spacing} from '@/theme';

interface PageErrorProps {
  description: string; // e.g. net::ERR_TIMED_OUT
  code: number; // Android WebViewClient.ERROR_*, negative
  onRetry: () => void;
}

// Android WebViewClient error codes
const ERROR_HOST_LOOKUP = -2;
const ERROR_CONNECT = -6;
const ERROR_TIMEOUT = -8;

// what the user can do about the error
const explain = (description: string, code: number): string => {
  if (description.includes('INTERNET_DISCONNECTED')) {
    return "Ton téléphone n'est pas connecté à internet.";
  }
  if (code === ERROR_HOST_LOOKUP || description.includes('NAME_NOT_RESOLVED')) {
    return "Cette adresse n'existe pas. Vérifie qu'elle est bien écrite.";
  }
  if (
    code === ERROR_TIMEOUT ||
    code === ERROR_CONNECT ||
    description.includes('TIMED_OUT')
  ) {
    return 'Le site ne répond pas. Il est peut-être bloqué sur ce réseau.';
  }
  return 'Vérifie l’adresse ou ta connexion, puis réessaie.';
};

// Shown over the page when it could not be opened
export default function PageError({
  description,
  code,
  onRetry,
}: PageErrorProps) {
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: colors.background,
          justifyContent: 'center',
          alignItems: 'center',
          gap: spacing.sm,
        },
      ]}>
      <EmptyState
        icon="explore"
        title="Impossible d'ouvrir cette page"
        message={explain(description, code)}
      />
      <Button
        title="Réessayer"
        icon="refresh"
        variant="secondary"
        onPress={onRetry}
      />
      {/* the technical reason, for whoever has to fix it */}
      <AppText
        variant="caption"
        color="tertiary"
        style={{marginTop: spacing.md}}>
        {description || `Erreur ${code}`}
      </AppText>
    </View>
  );
}
