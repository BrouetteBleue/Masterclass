import React from 'react';
import {Pressable} from 'react-native';
import Svg, {Path} from 'react-native-svg';

interface PlayerBtnProps {
  svgPaths: string[];
  fill?: string;
  onPress: () => void;
  viewBox?: string;
  size: number;
  label?: string; // read by the screen readers
  [key: string]: any; // Pour les propriétés supplémentaires
}

const PlayerBtn: React.FC<PlayerBtnProps> = ({
  svgPaths,
  fill,
  onPress,
  viewBox,
  size,
  label,
  ...restProps
}) => {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({pressed}) => ({opacity: pressed ? 0.5 : 1})}>
      <Svg
        width={size}
        height={size}
        viewBox={viewBox || '0 0 24 24'}
        {...restProps}>
        {svgPaths.map((path, index) => (
          <Path key={index} fill={fill || '#ffffff'} d={path} />
        ))}
      </Svg>
    </Pressable>
  );
};

export default PlayerBtn;
