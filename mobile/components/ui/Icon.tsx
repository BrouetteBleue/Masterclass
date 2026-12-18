import React from 'react';
import {StyleProp, ViewStyle} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {colors, sizes} from '@/theme';
import {icons, IconName} from '@/theme/icons';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export default function Icon({
  name,
  size = sizes.icon,
  color = colors.textPrimary,
  style,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      {icons[name].map(path => (
        <Path key={path} fill={color} d={path} />
      ))}
    </Svg>
  );
}
