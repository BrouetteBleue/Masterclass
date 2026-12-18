import React, {forwardRef, useState, useCallback} from 'react';
import {WebView, WebViewNavigation} from 'react-native-webview';
import {debounce} from 'lodash';
import {colors} from '@/theme';

interface WebViewProps {
  url: string;
  setUrl: (url: string) => void;
  setMediaInfos: (mediaInfos: {url: string; title: string}) => void;
  setModalVisible: (visible: boolean) => void;
  setCanGoBack: (canGoBack: boolean) => void;
  setCanGoForward: (canGoForward: boolean) => void;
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
    let hlsUrls = []; // Tableau pour stocker les URLs HLS
    let lastHlsUrl = ''; // Variable pour stocker la dernière URL HLS jouée
  
    // Fonction pour envoyer les données à React Native
    function sendData(action, url) {
      let title = document.title;
      const data = { action: action, url: url, title: title };
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  
    // Surcharge de la méthode open de XMLHttpRequest pour détecter les requêtes HLS sur SoundCloud
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function() {
      this.addEventListener('load', function() {
        // Filtrer les URLs pour s'assurer qu'elles sont bien des flux audio SoundCloud
        if (this.responseURL.includes('hls') && this.responseURL.includes('soundcloud:tracks')) {
          hlsUrls.push(this.responseURL); // Stocker l'URL HLS
          lastHlsUrl = hlsUrls[hlsUrls.length - 1]; // Prendre toujours la dernière URL
  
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
      setUrl(navState.url);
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
          style={{flex: 5, backgroundColor: colors.background}}
          onMessage={onMessageHandler}
          onNavigationStateChange={onNavigationStateChange}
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
