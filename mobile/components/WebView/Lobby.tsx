import React from 'react';
import {
  Image,
  ImageSourcePropType,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import AppText from '@/components/ui/AppText';
import {useGridItemWidth} from '@/hooks/useGridItemWidth';
import {colors, motion, radius, spacing} from '@/theme';

interface LobbyProps {
  redirectToWebsite: (url: string) => void;
}

const sites: {name: string; url: string; logo: ImageSourcePropType}[] = [
  {
    name: 'YouTube',
    url: 'https://youtube.com',
    logo: require('@/assets/youtube.png'),
  },
  {
    name: 'SoundCloud',
    url: 'https://m.soundcloud.com',
    logo: require('@/assets/soundcloud.png'),
  },
  {name: 'X', url: 'https://m.x.com', logo: require('@/assets/twitter.png')},
  {
    name: 'TikTok',
    url: 'https://m.tiktok.com',
    logo: require('@/assets/tiktok.png'),
  },
];

export const Lobby = ({redirectToWebsite}: LobbyProps) => {
  const itemWidth = useGridItemWidth();

  return (
    <ScrollView
      style={{flex: 1}}
      contentContainerStyle={{padding: spacing.lg, gap: spacing.xl}}>
      <View style={{gap: spacing.sm, marginTop: spacing.sm}}>
        <AppText variant="display">Explorer</AppText>
        <AppText color="secondary">
          Ouvre un site et lance une vidéo ou un son : on te proposera de le
          garder dans ta bibliothèque.
        </AppText>
      </View>
      <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md}}>
        {sites.map(site => (
          <Pressable
            key={site.url}
            onPress={() => redirectToWebsite(site.url)}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir ${site.name}`}
            style={({pressed}) => ({
              width: itemWidth,
              padding: spacing.lg,
              gap: spacing.md,
              borderRadius: radius.lg,
              backgroundColor: pressed
                ? colors.surfaceHighlight
                : colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              transform: [{scale: pressed ? motion.pressedScale : 1}],
            })}>
            {/* brand logos are drawn for a light background: give them one */}
            <View
              style={{
                width: 48,
                height: 48,
                padding: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: colors.white,
              }}>
              <Image
                source={site.logo}
                resizeMode="contain"
                style={{width: '100%', height: '100%'}}
              />
            </View>
            <View style={{gap: spacing.xxs}}>
              <AppText variant="bodyStrong">{site.name}</AppText>
              <AppText variant="caption" color="tertiary" numberOfLines={1}>
                {site.url.replace(/^https:\/\/(m\.)?/, '')}
              </AppText>
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
};
