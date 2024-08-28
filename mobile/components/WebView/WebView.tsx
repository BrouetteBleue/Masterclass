import React, {forwardRef} from 'react';
import {WebView, WebViewNavigation} from 'react-native-webview';
// import {debounce} from 'lodash';

interface WebViewProps {
  url: string;
  // setUrl: (url: string) => void;
  // active?: boolean;
}

export const WebViewComponent = forwardRef<WebView, WebViewProps>(
  ({url}, ref) => {
    // const [isMessageProcessing, setIsMessageProcessing] = useState(false);

    const onDebugMessageHandler = (event: any) => {
      console.log('Message du WebView:', event.nativeEvent.data);
    };

    // const debouncedOnMessage = debounce(data => {
    //   if (isMessageProcessing) {
    //     console.log('Message ignoré :', data);
    //     return;
    //   }
    //   console.log('Message reçu :', data);

    //   setIsMessageProcessing(true);
    //   setMediaInfos({url: data.url, title: data.title});
    //   setModalVisible(true);
    // }, 500); // Attend 500ms avant d'exécuter

    // const onMessageHandler = (event: any) => {
    //   debouncedOnMessage(JSON.parse(event.nativeEvent.data));
    // };

    const onNavigationStateChange = (navState: WebViewNavigation) => {
      console.log(navState.url);
    };

    return (
      <>
        <WebView
          ref={ref}
          source={{
            uri: url,
            // headers: {
            //   'user-agent':
            //     'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1',
            // },
          }}
          style={{flex: 5, backgroundColor: 'green'}}
          onMessage={onDebugMessageHandler}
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
