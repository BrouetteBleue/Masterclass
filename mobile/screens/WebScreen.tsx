/* eslint-disable */
import React, {useState, useRef} from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {Lobby} from '@/components/WebView/Lobby';
import {NavigationBar} from '@/components/WebView/NavigationBar';
import {SearchBar} from '@/components/WebView/SearchBar';
import {WebViewComponent} from '@/components/WebView/WebView';
import {DownloadModal} from '@/components/WebView/DownloadModal';

export default function WebScreen() {
  const [uri, setUri] = useState('');
  const webViewRef = useRef<WebView<object>>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [directoryModalVisible, setDirectoryModalVisible] = useState(false);
  const [mediaInfos, setMediaInfos] = useState({url: '', title: ''});
  const [isWebViewVisible, setIsWebViewVisible] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const displayDlModal = () => {
    setTimeout(() => {
      setModalVisible(true);
    }, 2000);
  };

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

  const handleButtonPress = (url: string) => {
    setUri(url);
    setIsWebViewVisible(true);
  };

  return (
    <SafeAreaView edges={['top']} style={{flex: 1, backgroundColor: 'white'}}>
      <SearchBar setSearchedUrl={handleButtonPress} />
      {isWebViewVisible && (
        <>
          <WebViewComponent
            ref={webViewRef}
            url={uri}
            setUrl={(url: string) => setUri(url)}
            setMediaInfos={(mediaInfos: {url: string; title: string}) => {
              setMediaInfos(mediaInfos);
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

      {!isWebViewVisible && <Lobby redirectToWebsite={redirectToWebsite} />}

      <DownloadModal
        {...{
          modalVisible,
          setModalVisible,
          directoryModalVisible,
          setDirectoryModalVisible,
          mediaInfos,
        }}
      />
    </SafeAreaView>
  );
}
