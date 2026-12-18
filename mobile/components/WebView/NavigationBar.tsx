import React from 'react';
import {Pressable, Share, StyleSheet, View} from 'react-native';
import AppText from '@/components/ui/AppText';
import IconButton from '@/components/ui/IconButton';
import {colors, radius, spacing} from '@/theme';

// The tab button shows how many tabs are open, like a browser
const TabCountButton = ({
  count,
  onPress,
}: {
  count: number;
  onPress: () => void;
}) => (
  <Pressable
    onPress={onPress}
    hitSlop={8}
    accessibilityRole="button"
    accessibilityLabel={`Onglets, ${count} ouverts`}
    style={({pressed}) => [styles.tabButton, {opacity: pressed ? 0.6 : 1}]}>
    <View style={styles.tabCount}>
      <AppText variant="label" style={{fontSize: count > 99 ? 9 : 12}}>
        {count > 99 ? '99+' : count}
      </AppText>
    </View>
  </Pressable>
);

export const NavigationBar = ({
  goBack,
  goForward,
  canGoBack,
  canGoForward,
  currentUrl,
  tabCount,
  onShowTabs,
}: WVNavigationBar) => {
  const share = async () => {
    try {
      await Share.share({message: currentUrl});
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <View style={styles.navBar}>
      <IconButton
        icon="arrowBack"
        label="Page précédente"
        onPress={goBack}
        disabled={!canGoBack}
      />
      <IconButton
        icon="arrowForward"
        label="Page suivante"
        onPress={goForward}
        disabled={!canGoForward}
      />
      <IconButton
        icon="share"
        label="Partager"
        onPress={share}
        disabled={!currentUrl}
      />
      <TabCountButton count={tabCount} onPress={onShowTabs} />
    </View>
  );
};

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  tabButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCount: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 3,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
