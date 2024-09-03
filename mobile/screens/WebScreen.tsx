/* eslint-disable */
import React, {useState, useEffect, useRef} from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  SafeAreaView,
  Share,
  TouchableOpacity,
  TextInput,
  Button,
  Modal,
  Image,
  FlatList,
  Dimensions,
} from 'react-native';
import {WebView, WebViewNavigation} from 'react-native-webview';
import PlayerBtn from '@/components/Buttons/PlayerBtn';
import { Lobby } from '@/components/WebView/Lobby';
import { NavigationBar } from '@/components/WebView/NavigationBar';
import { SearchBar } from '@/components/WebView/SearchBar';
import { WebViewComponent } from '@/components/WebView/WebView';
import { DownloadModal } from '@/components/WebView/DownloadModal';

export default function WebScreen() {
  const [uri, setUri] = useState('');
  const [textInputValue, setTextInputValue] = useState('');
  const webViewRef = useRef<WebView | null>(null);
  const [prevUrl, setPrevUrl] = useState('');
  const [isMessageProcessing, setIsMessageProcessing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [directoryModalVisible, setDirectoryModalVisible] = useState(false);
  const windowWidth = Dimensions.get('window').width;
  const windowHeight = Dimensions.get('window').height - 90;
  const [folders, setFolders] = useState([]);
  const [mediaInfos, setMediaInfos] = useState({url: '', title: ''});
  const [isWebViewVisible, setIsWebViewVisible] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const displayDlModal = () => {
    setTimeout(() => {
      setModalVisible(true);
    }, 2000);
  }

  const redirectToWebsite = (url: string) => {
    setIsWebViewVisible(true);
    setUri(url);
  };

    const goBack = () => {
      if (webViewRef.current) {
        webViewRef.current.goBack();
      }
    };

    const goForward = () => {
      if (webViewRef.current) webViewRef.current.goForward();
    };

  // eslint-disable-next-line prettier/prettier

  const fetchVideoUrl = async (url: string) => {
    const apiUrl = `https://192.168.1.34:3000/getVideoUrl?url=${encodeURIComponent(url)}`;
    const response = await fetch(apiUrl);
    const decodedData = await response.json();
    return decodedData.url;
  };

  const handleButtonPress = (url: string) => {
    setUri(url);
    setIsWebViewVisible(true);
  };

  return (
    <SafeAreaView style={{flex: 1, backgroundColor: 'white'}}>
      <SearchBar setSearchedUrl={handleButtonPress} />
      {isWebViewVisible && (
        <>
        <WebViewComponent
          ref={webViewRef}
          url={uri}
          setUrl={(url: string) => setUri(url)}
          setMediaInfos={(mediaInfos: {url: string, title: string}) => {setMediaInfos(mediaInfos)
            console.log("ICICICICICICICICICICICI : " + mediaInfos.title)
          }}
          setModalVisible={displayDlModal}
          setCanGoBack={setCanGoBack}
          setCanGoForward={setCanGoForward}
        />
        <NavigationBar
          goBack={goBack}
          goForward={goForward}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
          loadUrl={(url: string) => setUri(url)}
        />
        </>
        
      )}

      {!isWebViewVisible && (
        <Lobby redirectToWebsite={redirectToWebsite} />
      )}

      <DownloadModal {...{modalVisible, setModalVisible, directoryModalVisible, setDirectoryModalVisible, mediaInfos, uri}} />

      
    </SafeAreaView>
  );
}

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
