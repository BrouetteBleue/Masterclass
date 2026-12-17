import React, {useState} from 'react';
import {
  View,
  Share,
  Button,
  Modal,
  FlatList,
  TouchableOpacity,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';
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
    <TouchableOpacity
      style={styles.windowItem}
      onPress={() => selectWindow(index)}>
      <Text>{item.url}</Text>
    </TouchableOpacity>
  );

  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-around',
          padding: 10,
        }}>
        <Button title="Back" onPress={goBack} disabled={!canGoBack} />
        <Button title="Forward" onPress={goForward} disabled={!canGoForward} />
        <Button title="Share" onPress={share} />
        <Button title="Fenêtres" onPress={() => handleShowWindows()} />
      </View>
      <Modal
        visible={showWindowsModal}
        onRequestClose={() => setShowWindowsModal(false)}>
        <Pressable onPress={() => setShowWindowsModal(false)}>
          <Text>X</Text>
        </Pressable>
        <FlatList
          data={windows}
          renderItem={renderWindowItem}
          keyExtractor={(item, index) => index.toString()}
        />
        <Button
          title="Ajouter Fenêtre"
          onPress={() => addWindow('https://m.soundcloud.com/')}
        />
      </Modal>
    </>
  );
};
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 10,
  },
  windowItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
});
