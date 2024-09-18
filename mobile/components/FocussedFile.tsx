import React, {useState, useEffect} from 'react';
import {BlurView} from '@react-native-community/blur';
import {
  SafeAreaView,
  View,
  Dimensions,
  Text,
  Image,
  Pressable,
} from 'react-native';
import {getThumbnail} from '@/functions/Files';
import {useFocussedFile} from '@/hooks/useFocussedFile';

interface FocussedFileProps {
  id: number;
  x: number;
  y: number;
}

export const FocussedFile = ({id, x, y}: FocussedFileProps) => {
  const windowHeight = Dimensions.get('window').height;
  const windowWidth = Dimensions.get('window').width;
  const [thumbnail, setThumbnail] = useState<{uri: string} | undefined>(undefined);
  const {setFocussedFileId} = useFocussedFile();

  useEffect(() => {
    getThumbnail(id).then(res => {
      setThumbnail({uri: res});
    });
  }, [id]);

  return (
    <>
      <Pressable
        style={{
          position: 'absolute',
          width: windowWidth,
          height: windowHeight,
          opacity: 1,
          //   backgroundColor: 'blue',
          //   zIndex: -10,
        }}
        onPress={() => {
          setFocussedFileId(null);
        }}>
        <BlurView
          style={{
            position: 'absolute',
            width: windowWidth,
            height: windowHeight,
          }}
          blurType="dark"
          blurAmount={10}
        />
        <View
          style={{
            position: 'absolute',
            width: windowWidth * 0.6,
            //   height: windowHeight,
            justifyContent: 'flex-start',
            alignItems: 'center',
            alignSelf: 'center',
            top: '10%',
            // backgroundColor: 'white',
            borderBottomLeftRadius: 20,
            borderBottomRightRadius: 20,
          }}>
          <Image source={thumbnail} style={{width: 100, height: 70}} />
          <View
            style={{
              width: '100%',
              // height: '100%',
              marginTop: 20,
              backgroundColor: 'white',
              borderRadius: 20,
              paddingTop: 10,
            }}>
            <Text
              style={{fontSize: 20, fontWeight: 'bold', borderBottomWidth: 1}}>
              Nom du dossier
            </Text>
            <Pressable
              style={{
                width: '100%',
                padding: 10,
                borderBottomWidth: 1,
                borderColor: 'black',
              }}>
              <Text>Rennomer </Text>
            </Pressable>
            <Pressable
              style={{
                width: '100%',
                padding: 10,
                borderBottomWidth: 1,
                borderColor: 'black',
              }}>
              <Text>Supprimer </Text>
            </Pressable>
            <Pressable
              style={{
                width: '100%',
                padding: 10,
                borderBottomWidth: 1,
                borderColor: 'black',
              }}>
              <Text>Déplacer </Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </>
  );
};
