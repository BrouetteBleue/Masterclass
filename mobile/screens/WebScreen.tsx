import React, {ComponentRef, useEffect, useRef, useState} from 'react';
import {PixelRatio, Platform, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {captureRef} from 'react-native-view-shot';
import {EventRegister} from 'react-native-event-listeners';
import {Lobby} from '@/components/WebView/Lobby';
import {NavigationBar} from '@/components/WebView/NavigationBar';
import {SearchBar} from '@/components/WebView/SearchBar';
import {WebViewComponent} from '@/components/WebView/WebView';
import {DownloadModal} from '@/components/WebView/DownloadModal';
import LoadingBar from '@/components/WebView/LoadingBar';
import PageError from '@/components/WebView/PageError';
import TabOverview from '@/components/WebView/TabOverview';
import {BROWSER_DATA_CLEARED, useBrowserTabs} from '@/hooks/useBrowserTabs';
import {colors} from '@/theme';
import {mediaKey} from '@/utils/url';

export default function WebScreen() {
  const browser = useBrowserTabs();
  const {activeId, activeTab} = browser;
  const [uri, setUri] = useState(''); // what the WebView loads, '' for the start page
  const webViewRef = useRef<WebView<object>>(null);
  const pageRef = useRef<ComponentRef<typeof View>>(null); // captured for the tab preview
  const [pageAspect, setPageAspect] = useState(1.6);
  const [isTabOverviewVisible, setIsTabOverviewVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [directoryModalVisible, setDirectoryModalVisible] = useState(false);
  const [mediaInfos, setMediaInfos] = useState({url: '', title: ''});
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [progress, setProgress] = useState<number | null>(null); // page loading
  const [loadError, setLoadError] = useState<{
    description: string;
    code: number;
  } | null>(null);
  // page that failed: Android then loads its own error page at the same
  // address, which must not hide our message
  const errorUrl = useRef<string | null>(null);

  // page being displayed, and media already downloaded or ignored: the page keeps
  // telling us about the media it plays, it must not bring the proposal back
  const currentUrl = useRef('');
  const detectedUrl = useRef('');
  const handledUrls = useRef(new Set<string>());

  const isWebViewVisible = uri !== '';

  const clearError = () => {
    errorUrl.current = null;
    setLoadError(null);
  };

  // another tab is shown: load its page, with a history of its own
  useEffect(() => {
    if (!activeTab) {
      return;
    }
    currentUrl.current = activeTab.url;
    setUri(activeTab.url);
    setCanGoBack(false);
    setCanGoForward(false);
    setProgress(null);
    setModalVisible(false);
    clearError();
    // only when the tab changes, not when its page does
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // open a page in the tab shown ('' shows the start page)
  const openInTab = (url: string) => {
    clearError();
    setUri(url);
    if (activeId !== null) {
      browser.patchTab(activeId, {url, title: ''});
    }
  };

  const handleMediaInfos = (infos: {url: string; title: string}) => {
    detectedUrl.current = infos.url;
    setMediaInfos(infos);
  };

  const displayDlModal = () => {
    setTimeout(() => {
      const url = detectedUrl.current;
      // the page may have changed during the delay
      // the same media, even if the site has since changed the address
      const key = mediaKey(url);
      if (
        key === mediaKey(currentUrl.current) &&
        !handledUrls.current.has(key)
      ) {
        setModalVisible(true);
      }
    }, 2000);
  };

  // closing the proposal (ignored or downloaded) settles this media
  const closeDlModal = (visible: boolean) => {
    if (!visible) {
      handledUrls.current.add(mediaKey(mediaInfos.url));
    }
    setModalVisible(visible);
  };

  const handleUrlChange = (url: string, title: string) => {
    currentUrl.current = url;
    setUri(url);
    if (activeId !== null) {
      browser.patchTab(activeId, {url, title});
    }
    // a proposal is about the media of the page it was made on
    if (mediaKey(url) !== mediaKey(detectedUrl.current)) {
      setModalVisible(false);
    }
  };

  const goHome = () => {
    setModalVisible(false);
    setProgress(null);
    openInTab('');
  };

  const handleLoadStart = (url: string) => {
    if (url === errorUrl.current) {
      return;
    }
    clearError();
    setProgress(0);
  };

  const handleLoadError = (description: string, code: number, url: string) => {
    errorUrl.current = url;
    setProgress(null);
    setLoadError({description, code});
  };

  // also the way out of the error screen
  const reload = () => {
    clearError();
    webViewRef.current?.reload();
  };

  // signed out of every site from the settings: the page shown follows
  useEffect(() => {
    const listener = EventRegister.addEventListener(BROWSER_DATA_CLEARED, () =>
      webViewRef.current?.reload(),
    );
    return () => {
      if (typeof listener === 'string') {
        EventRegister.removeEventListener(listener);
      }
    };
  }, []);

  const stopLoading = () => {
    webViewRef.current?.stopLoading();
    setProgress(null);
  };

  // like Safari, the overview shows the page as it was when it was left
  const showTabs = async () => {
    if (isWebViewVisible && activeId !== null && !loadError) {
      try {
        const tmpUri = await captureRef(pageRef, {
          format: 'jpg',
          quality: 0.6,
          // 320 dp wide: sharp on a card without a heavy file. The width is
          // in pixels on Android and in points on iOS
          width:
            Platform.OS === 'android'
              ? PixelRatio.getPixelSizeForLayoutSize(320)
              : 320,
        });
        await browser.setPreview(activeId, tmpUri);
      } catch (error) {
        console.warn('Aperçu de l’onglet impossible', error); // the card shows an icon
      }
    }
    setIsTabOverviewVisible(true);
  };

  const selectTab = (id: number) => {
    setIsTabOverviewVisible(false);
    browser.selectTab(id);
  };

  const newTab = async () => {
    setIsTabOverviewVisible(false);
    await browser.newTab();
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={{flex: 1, backgroundColor: colors.background}}>
      <SearchBar
        setSearchedUrl={openInTab}
        onHome={isWebViewVisible ? goHome : undefined}
        currentUrl={uri}
        isLoading={progress !== null && progress < 1}
        onReload={isWebViewVisible ? reload : undefined}
        onStop={stopLoading}
      />
      {isWebViewVisible && <LoadingBar progress={progress} />}
      <View
        ref={pageRef}
        collapsable={false}
        style={{flex: 1, backgroundColor: colors.background}}
        onLayout={({nativeEvent: {layout}}) =>
          setPageAspect(layout.height / layout.width)
        }>
        {isWebViewVisible ? (
          <>
            <WebViewComponent
              key={activeId ?? 'none'}
              ref={webViewRef}
              url={uri}
              setUrl={handleUrlChange}
              setMediaInfos={handleMediaInfos}
              setModalVisible={displayDlModal}
              setCanGoBack={setCanGoBack}
              setCanGoForward={setCanGoForward}
              onLoadStart={handleLoadStart}
              onLoadProgress={setProgress}
              onLoadError={handleLoadError}
            />
            {loadError && <PageError {...loadError} onRetry={reload} />}
          </>
        ) : (
          <Lobby redirectToWebsite={openInTab} />
        )}
      </View>
      <NavigationBar
        goBack={() => webViewRef.current?.goBack()}
        goForward={() => webViewRef.current?.goForward()}
        canGoBack={isWebViewVisible && canGoBack}
        canGoForward={isWebViewVisible && canGoForward}
        currentUrl={uri}
        tabCount={browser.tabs.length}
        onShowTabs={showTabs}
      />

      <TabOverview
        visible={isTabOverviewVisible}
        tabs={browser.tabs}
        activeId={activeId}
        pageAspect={pageAspect}
        onSelect={selectTab}
        onClose={browser.closeTab}
        onNew={newTab}
        onDone={() => setIsTabOverviewVisible(false)}
      />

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
