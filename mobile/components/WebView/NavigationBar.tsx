import React, {useState} from 'react';
import {View, Share, Modal, FlatList, Pressable, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import {colors, spacing} from '@/theme';
import {insertWindow} from '@/functions/Windows';
import {getWindows} from '@/functions/Windows';

interface windowItemProps {
  item: BrowserWindow;
  index: number;
}

export const NavigationBar = ({
  goBack,
  goForward,
  canGoBack,
  canGoForward,
  loadUrl,
}: WVNavigationBar) => {
  const [showWindowsModal, setShowWindowsModal] = useState(false);
  const [windows, setWindows] = useState<BrowserWindow[]>([]);
  const insets = useSafeAreaInsets();

  const addWindow = (url: string) => {
    const newWindow: BrowserWindow = {
      id: windows.length,
      name: 'test de zinzin',
      url,
      preview: 'oui',
      date: new Date(),
    };
    insertWindow(newWindow.name, newWindow.url, newWindow.preview);
    setWindows([...windows, newWindow]);
  };

  const share = async () => {
    try {
      const result = await Share.share({
        message: 'Check out this website!',
        // Vous pouvez aussi partager l'URL actuelle du WebView
      });
    } catch (error) {
      console.error(error);
    }
  };

  const selectWindow = (index: any) => {
    const newWindows = windows.map((window, idx) => ({
      ...window,
      active: idx === index,
    }));
    setWindows(newWindows);
    setShowWindowsModal(false);
    loadUrl(newWindows[index].url);
    // webViewRef.current?.loadUrl(newWindows[index].url);
  };

  const handleShowWindows = async () => {
    const windows = await getWindows();
    setWindows(windows);
    setShowWindowsModal(true);
  };

  const renderWindowItem = ({item, index}: windowItemProps) => (
    <Pressable
      style={({pressed}) => [
        styles.windowItem,
        pressed && {backgroundColor: colors.surfaceHighlight},
      ]}
      onPress={() => selectWindow(index)}>
      <Icon name="tabs" size={20} color={colors.textSecondary} />
      <AppText numberOfLines={1} style={{flex: 1}}>
        {item.url}
      </AppText>
    </Pressable>
  );

  return (
    <>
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
        <IconButton icon="share" label="Partager" onPress={share} />
        <IconButton
          icon="tabs"
          label="Fenêtres"
          onPress={() => handleShowWindows()}
        />
      </View>
      <Modal
        visible={showWindowsModal}
        animationType="slide"
        backdropColor={colors.background}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setShowWindowsModal(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.background,
            paddingTop: insets.top,
            paddingBottom: insets.bottom + spacing.lg,
          }}>
          <View style={styles.modalHeader}>
            <AppText variant="title" style={{flex: 1}}>
              Fenêtres
            </AppText>
            <IconButton
              icon="close"
              label="Fermer"
              variant="filled"
              size={20}
              onPress={() => setShowWindowsModal(false)}
            />
          </View>
          <FlatList
            data={windows}
            renderItem={renderWindowItem}
            keyExtractor={(item, index) => index.toString()}
            ListEmptyComponent={
              <EmptyState
                icon="tabs"
                title="Aucune fenêtre"
                message="Les fenêtres ouvertes apparaîtront ici."
              />
            }
          />
          <Button
            title="Nouvelle fenêtre"
            icon="add"
            variant="secondary"
            onPress={() => addWindow('https://m.soundcloud.com/')}
            style={{marginHorizontal: spacing.lg}}
          />
        </View>
      </Modal>
    </>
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
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  windowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
