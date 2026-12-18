import React, {forwardRef, useState, useCallback} from 'react';
import {WebView, WebViewNavigation} from 'react-native-webview';
import {debounce} from 'lodash';
import {colors} from '@/theme';

interface WebViewProps {
  url: string;
  setUrl: (url: string, title: string) => void; // the page shown changed
  setMediaInfos: (mediaInfos: {url: string; title: string}) => void;
  setModalVisible: (visible: boolean) => void;
  setCanGoBack: (canGoBack: boolean) => void;
  setCanGoForward: (canGoForward: boolean) => void;
  onLoadStart?: (url: string) => void;
  onLoadProgress?: (progress: number) => void; // 0 to 1
  // description e.g. net::ERR_TIMED_OUT, code: Android WebViewClient.ERROR_*
  onLoadError?: (description: string, code: number, url: string) => void;
}

export const WebViewComponent = forwardRef<WebView<object>, WebViewProps>(
  (
    {
      url,
      setUrl,
      setMediaInfos,
      setModalVisible,
      setCanGoBack,
      setCanGoForward,
      onLoadStart,
      onLoadProgress,
      onLoadError,
    },
    ref,
  ) => {
    const [isMessageProcessing, setIsMessageProcessing] = useState(false);

    const debouncedOnMessage = useCallback(
      debounce(data => {
        if (isMessageProcessing) {
          console.log('Message ignoré :', data);
          return;
        }

        console.log('Message reçu :', data);

        setIsMessageProcessing(true);
        // Traitement des messages
        setMediaInfos({url: data.url, title: data.title});
        setModalVisible(true);

        // Réinitialisation de isMessageProcessing après un délai
        setTimeout(() => setIsMessageProcessing(false), 500);
      }, 500),
      [isMessageProcessing],
    );

    const onMessageHandler = useCallback(
      (event: any) => {
        debouncedOnMessage(JSON.parse(event.nativeEvent.data));
      },
      [debouncedOnMessage],
    );

    const injectedJavaScript = `
    // Fonction pour envoyer les données à React Native
    function sendData(action, url) {
      const data = { action: action, url: url, title: document.title };
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  
    // Surcharge de la méthode open de XMLHttpRequest pour détecter les requêtes HLS sur SoundCloud
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function() {
      this.addEventListener('load', function() {
        // Filtrer les URLs pour s'assurer qu'elles sont bien des flux audio SoundCloud
        if (this.responseURL.includes('hls') && this.responseURL.includes('soundcloud:tracks')) {
          // Ajouter un délai pour permettre à l'URL de la page de se mettre à jour
          setTimeout(() => {
            // Envoyer l'URL de la page actuelle après un court délai
            sendData('play', window.location.href);
          }, 1000); // 1 seconde de délai, à ajuster si nécessaire
        }
      });
      originalOpen.apply(this, arguments);
    };
  
    // Détecter les vidéos sur les sites comme YouTube
    document.addEventListener('play', function(e) {
      if (e.target.tagName === 'VIDEO') {
        // Envoyer l'URL et l'action de la vidéo en cours de lecture
        sendData('play', window.location.href);
      }
    }, true);

    // Une vidéo en lecture automatique a pu démarrer avant ce script
    if ([...document.querySelectorAll('video')].some(video => !video.paused)) {
      sendData('play', window.location.href);
    }
    true;
  `;

    const onNavigationStateChange = (navState: WebViewNavigation) => {
      console.log(navState.url);

      // let url = navState.url;

      // if (url !== prevUrl) {
      //   console.log('La derniere url de requete est :', lastHlsUrl);
      //   console.log("L'URL actuelle est :", currentUrl);
      //   lastHlsUrl = '';
      //   lastVideoUrl = '';
      //   lastVideoTitle = '';
      //   currentTitle = '';
      //   currentUrl = '';
      //   isMusicAlreadyPlayed = false;
      //   console.log('Réinitialisation de lastHlsUrl il vaut : ' + lastHlsUrl);
      //   console.log("L'URL actuelle est :", url);
      //   setPrevUrl(url);
      // }
      setUrl(navState.url, navState.title);
      setCanGoBack(navState.canGoBack);
      setCanGoForward(navState.canGoForward);
      // // Réinjecte le JavaScript lorsque la navigation change
      // if (uri.includes('soundcloud')) {
      //   webViewRef.current?.injectJavaScript(SoundcloudJavascript);
      // } else if (uri.includes('youtube')) {
      //   webViewRef.current?.injectJavaScript(YoutubeJavascript);
      // }
    };

    // const onMessageHandler = (event: any) => {
    //   const data = JSON.parse(event.nativeEvent.data);
    //   console.log('Message reçu :', data);
    //   // setMediaInfos({ url: data.url, title: data.title });
    //   // setModalVisible(true);
    // };

    return (
      <>
        <WebView
          ref={ref}
          source={{uri: url}}
          // injectedJavaScript={
          //   uri.includes('soundcloud')
          //     ? SoundcloudJavascript
          //     : uri.includes('youtube')
          //     ? YoutubeJavascript
          //     : null
          // }
          injectedJavaScript={injectedJavaScript}
          // like a browser: a page without background of its own is white
          style={{flex: 5, backgroundColor: colors.white}}
          onMessage={onMessageHandler}
          onNavigationStateChange={onNavigationStateChange}
          onLoadStart={({nativeEvent}) => onLoadStart?.(nativeEvent.url)}
          onLoadProgress={({nativeEvent}) =>
            onLoadProgress?.(nativeEvent.progress)
          }
          onError={({nativeEvent}) =>
            onLoadError?.(
              nativeEvent.description,
              nativeEvent.code,
              nativeEvent.url,
            )
          }
          // the screen shows its own error message over the page
          renderError={() => <></>}
          originWhitelist={['*']}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled={true}
          cacheEnabled={false}
          cacheMode={'LOAD_NO_CACHE'} // potentiellement enlever ces 3 lignes
          domStorageEnabled={true}
          onHttpError={syntheticEvent => {
            const {nativeEvent} = syntheticEvent;
            console.warn(
              'WebView received error status code: ',
              nativeEvent.statusCode,
            );
          }}
          // setSupportMultipleWindows={false}
          // startInLoadingState={true}
          // incognito={true}
          // thirdPartyCookiesEnabled={false}
          // sharedCookiesEnabled={true}
        />
      </>
    );
  },
);
WebViewComponent.displayName = 'WebViewComponent';
