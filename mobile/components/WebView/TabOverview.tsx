// All the tabs as cards, like Safari on iPhone: tap to open, swipe or × to close
import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AppText from '@/components/ui/AppText';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import {BrowserTab} from '@/functions/Windows';
import {toAbsolute} from '@/functions/paths';
import {useGridItemWidth} from '@/hooks/useGridItemWidth';
import {colors, motion, radius, spacing} from '@/theme';

interface TabOverviewProps {
  visible: boolean;
  tabs: BrowserTab[];
  activeId: number | null;
  pageAspect: number; // height / width of the page, the shape of the previews
  onSelect: (id: number) => void;
  onClose: (id: number) => void;
  onNew: () => void;
  onDone: () => void;
}

const CARD_ASPECT = 1.35; // height / width of a card
const SWIPE_DISTANCE = 0.3; // share of the card width that closes it
const SWIPE_VELOCITY = 0.5; // or a quick flick

const hostOf = (url: string) => {
  const match = /^[a-z]+:\/\/([^/?#]+)/i.exec(url);
  return match ? match[1].replace(/^(www|m)\./, '') : '';
};

const Favicon = ({url}: {url: string}) => {
  const [failed, setFailed] = useState(false);
  const host = /^[a-z]+:\/\/([^/?#]+)/i.exec(url)?.[1];

  if (!host || failed) {
    return <Icon name="explore" size={16} color={colors.textTertiary} />;
  }
  return (
    <Image
      source={{uri: `https://${host}/favicon.ico`}}
      onError={() => setFailed(true)}
      style={{width: 16, height: 16, borderRadius: 4}}
    />
  );
};

interface TabCardProps {
  tab: BrowserTab;
  index: number;
  isActive: boolean;
  width: number;
  pageAspect: number;
  onSelect: () => void;
  onClose: () => void;
}

const TabCard = ({
  tab,
  index,
  isActive,
  width,
  pageAspect,
  onSelect,
  onClose,
}: TabCardProps) => {
  const {width: screenWidth} = useWindowDimensions();
  const appear = useRef(new Animated.Value(0)).current; // entrance
  const swipe = useRef(new Animated.Value(0)).current; // horizontal drag
  const leave = useRef(new Animated.Value(1)).current; // closing with ×

  useEffect(() => {
    Animated.spring(appear, {
      toValue: 1,
      delay: Math.min(index, 8) * 35, // cards arrive one after the other
      speed: 18,
      bounciness: 6,
      useNativeDriver: false,
    }).start();
  }, [appear, index]);

  const close = () =>
    Animated.timing(leave, {
      toValue: 0,
      duration: motion.normal,
      useNativeDriver: false,
    }).start(onClose);

  const pan = useRef(
    PanResponder.create({
      // only a horizontal move: the list still scrolls vertically
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: Animated.event([null, {dx: swipe}], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        if (
          Math.abs(g.dx) > width * SWIPE_DISTANCE ||
          Math.abs(g.vx) > SWIPE_VELOCITY
        ) {
          const direction = Math.sign(g.dx || g.vx);
          Animated.timing(swipe, {
            toValue: direction * screenWidth,
            duration: motion.fast + 30,
            useNativeDriver: false,
          }).start(onClose);
        } else {
          Animated.spring(swipe, {toValue: 0, useNativeDriver: false}).start();
        }
      },
      onPanResponderTerminate: () =>
        Animated.spring(swipe, {toValue: 0, useNativeDriver: false}).start(),
    }),
  ).current;

  const swipeFade = swipe.interpolate({
    inputRange: [-width, 0, width],
    outputRange: [0.2, 1, 0.2],
    extrapolate: 'clamp',
  });
  const title = tab.title || hostOf(tab.url) || 'Page d’accueil';

  return (
    <Animated.View
      {...pan.panHandlers}
      style={{
        width,
        opacity: Animated.multiply(Animated.multiply(appear, swipeFade), leave),
        transform: [
          {translateX: swipe},
          {
            scale: Animated.multiply(
              appear.interpolate({inputRange: [0, 1], outputRange: [0.88, 1]}),
              leave.interpolate({inputRange: [0, 1], outputRange: [0.8, 1]}),
            ),
          },
        ],
      }}>
      <Pressable
        onPress={onSelect}
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir l’onglet ${title}`}
        accessibilityState={{selected: isActive}}
        style={({pressed}) => [
          styles.preview,
          {
            height: width * CARD_ASPECT,
            borderColor: isActive ? colors.accent : colors.border,
            transform: [{scale: pressed ? motion.pressedScale : 1}],
          },
        ]}>
        {tab.preview ? (
          // the top of the page, as wide as the card
          <Image
            source={{uri: toAbsolute(tab.preview)}}
            style={{width: '100%', aspectRatio: 1 / pageAspect}}
          />
        ) : (
          <View style={styles.empty}>
            <Icon name="explore" size={32} color={colors.textTertiary} />
          </View>
        )}
      </Pressable>
      <IconButton
        icon="close"
        label={`Fermer l’onglet ${title}`}
        variant="overlay"
        size={14}
        onPress={close}
        style={styles.close}
      />
      <View style={styles.caption}>
        <Favicon url={tab.url} />
        <AppText
          variant="caption"
          color={isActive ? 'primary' : 'secondary'}
          numberOfLines={1}
          style={{flex: 1}}>
          {title}
        </AppText>
      </View>
    </Animated.View>
  );
};

export default function TabOverview({
  visible,
  tabs,
  activeId,
  pageAspect,
  onSelect,
  onClose,
  onNew,
  onDone,
}: TabOverviewProps) {
  const insets = useSafeAreaInsets();
  const cardWidth = useGridItemWidth();
  const count = tabs.length;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDone}>
      <View style={[styles.screen, {paddingTop: insets.top}]}>
        <ScrollView contentContainerStyle={styles.grid}>
          {tabs.map((tab, index) => (
            <TabCard
              key={tab.id}
              tab={tab}
              index={index}
              isActive={tab.id === activeId}
              width={cardWidth}
              pageAspect={pageAspect}
              onSelect={() => onSelect(tab.id)}
              onClose={() => onClose(tab.id)}
            />
          ))}
        </ScrollView>
        <View
          style={[styles.toolbar, {paddingBottom: insets.bottom + spacing.sm}]}>
          <IconButton
            icon="add"
            label="Nouvel onglet"
            size={28}
            onPress={onNew}
          />
          <AppText variant="bodyStrong">
            {count} {count > 1 ? 'onglets' : 'onglet'}
          </AppText>
          <Pressable
            onPress={onDone}
            accessibilityRole="button"
            hitSlop={12}
            style={({pressed}) => ({opacity: pressed ? 0.6 : 1})}>
            <AppText variant="bodyStrong" color="accent">
              OK
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    rowGap: spacing.xl,
    padding: spacing.lg,
  },
  preview: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderWidth: 2,
    backgroundColor: colors.surface,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    padding: spacing.xs + 2,
  },
  caption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xxs,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
