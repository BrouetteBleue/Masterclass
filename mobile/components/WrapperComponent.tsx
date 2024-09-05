// WrapperComponent to display the media player over all the screens
import React from 'react';
import {SafeAreaView} from 'react-native';
import BottomTab from '@/components/BottomTab';
import MediaPlayer from '@/components/MediaPlayer';
import {useCurrentUrl} from '@/hooks/useCurrentUrl';
import {NavigationProvider} from '@/hooks/useHeaderContext';
import {RefreshProvider} from '@/hooks/useRefreshHomeContext';

const WrapperComponent = () => {
  const {currentUrl, setCurrentUrl} = useCurrentUrl();

  return (
    <>
      <NavigationProvider>
        <RefreshProvider>
          <BottomTab />
        </RefreshProvider>
      </NavigationProvider>
      {/* Ajouter marginTop: 50 si on est sur iphone */}
      <SafeAreaView style={{flex: 1, position: 'absolute', top: 0, left: 0}}>
        {currentUrl && (
          <MediaPlayer uri={currentUrl} onClose={() => setCurrentUrl(null)} />
        )}
      </SafeAreaView>
    </>
  );
};

export default WrapperComponent;
