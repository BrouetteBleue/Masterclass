import {View, Animated, Text, PanResponder, Dimensions} from 'react-native';
import React, {useState, useEffect, useRef} from 'react';
import {Video, ResizeMode} from 'expo-av';
import {EventRegister} from 'react-native-event-listeners';
import MediaPlayerControl, {LoopState} from '@/components/MediaPlayerControl';

export default function VideoPlayer({uri, isPlaying, videoRef, resizeMode}) {
  return (
    <Video
      ref={videoRef}
      source={require('@/assets/template.mp4')}
      resizeMode={resizeMode}
      shouldPlay={isPlaying}
      style={{width: '100%', height: '100%', backgroundColor: 'black'}}
    />
  );
}
