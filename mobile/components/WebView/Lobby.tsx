import React from 'react';
import {Text, View, Pressable, Image} from 'react-native';

interface LobbyProps {
  redirectToWebsite: (url: string) => void;
}

export const Lobby = ({redirectToWebsite}: LobbyProps) => {
  return (
    <View
      style={{
        zIndex: 99999,
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
        flexWrap: 'wrap',
        padding: 10,
        width: '100%',
        height: '100%',
        backgroundColor: '#FB923C',
      }}>
      <Pressable onPress={() => redirectToWebsite('https://youtube.com')}>
        <Image
          source={require('@/assets/youtube.png')}
          style={{width: 100, height: 100}}
        />
        <Text>Youtube</Text>
      </Pressable>
      <Pressable onPress={() => redirectToWebsite('https://m.soundcloud.com')}>
        <Image
          source={require('@/assets/soundcloud.png')}
          style={{width: 100, height: 100}}
        />
        <Text>Soundcloud</Text>
      </Pressable>
      <Pressable onPress={() => redirectToWebsite('https://m.x.com')}>
        <Image
          source={require('@/assets/twitter.png')}
          style={{width: 100, height: 100}}
        />
        <Text>Twitter</Text>
      </Pressable>
      <Pressable onPress={() => redirectToWebsite('https://m.tiktok.com')}>
        <Image
          source={require('@/assets/tiktok.png')}
          style={{width: 100, height: 100}}
        />
        <Text>TikTok</Text>
      </Pressable>
    </View>
  );
};
