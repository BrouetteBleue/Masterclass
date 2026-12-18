/* eslint-disable */
import React, {useState, useRef} from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {Lobby} from '@/components/WebView/Lobby';
import {NavigationBar} from '@/components/WebView/NavigationBar';
import {SearchBar} from '@/components/WebView/SearchBar';
import {WebViewComponent} from '@/components/WebView/WebView';
import {DownloadModal} from '@/components/WebView/DownloadModal';
import {colors} from '@/theme';

export default function WebScreen() {
  const [uri, setUri] = useState('');
  const webViewRef = useRef<WebView<object>>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [directoryModalVisible, setDirectoryModalVisible] = useState(false);
  const [mediaInfos, setMediaInfos] = useState({url: '', title: ''});
  const [isWebViewVisible, setIsWebViewVisible] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  // page being displayed, and media already downloaded or ignored: the page keeps
  // telling us about the media it plays, it must not bring the proposal back
  const currentUrl = useRef('');
  const detectedUrl = useRef('');
  const handledUrls = useRef(new Set<string>());

  const handleMediaInfos = (infos: {url: string; title: string}) => {
    detectedUrl.current = infos.url;
    setMediaInfos(infos);
  };

  const displayDlModal = () => {
    setTimeout(() => {
      const url = detectedUrl.current;
      // the page may have changed during the delay
      if (url === currentUrl.current && !handledUrls.current.has(url)) {
        setModalVisible(true);
      }
    }, 2000);
  };

  // closing the proposal (ignored or downloaded) settles this media
  const closeDlModal = (visible: boolean) => {
    if (!visible) {
      handledUrls.current.add(mediaInfos.url);
    }
    setModalVisible(visible);
  };

  const handleUrlChange = (url: string) => {
    currentUrl.current = url;
    setUri(url);
    // a proposal is about the media of the page it was made on
    if (url !== detectedUrl.current) {
      setModalVisible(false);
    }
  };

  const goHome = () => {
    setIsWebViewVisible(false);
    setModalVisible(false);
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
    <SafeAreaView
      edges={['top']}
      style={{flex: 1, backgroundColor: colors.background}}>
      <SearchBar
        setSearchedUrl={handleButtonPress}
        onHome={isWebViewVisible ? goHome : undefined}
      />
      {isWebViewVisible && (
        <>
          <WebViewComponent
            ref={webViewRef}
            url={uri}
            setUrl={handleUrlChange}
            setMediaInfos={handleMediaInfos}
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
          setModalVisible: closeDlModal,
          directoryModalVisible,
          setDirectoryModalVisible,
          mediaInfos,
        }}
      />
    </SafeAreaView>
  );
}
