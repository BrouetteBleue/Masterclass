import {useWindowDimensions} from 'react-native';
import {spacing} from '@/theme';

// Width of an item of the two-column grids, with the padding of the screen and the gap between them
export const useGridItemWidth = () => {
  const {width} = useWindowDimensions();
  return (width - spacing.lg * 2 - spacing.md) / 2;
};
