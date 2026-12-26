// Design tokens of the "Nocturne" art direction: see DESIGN.md.
// Every colour, size and radius of the app comes from here: never hard-code one in a component.
import {DarkTheme, Theme} from '@react-navigation/native';
import {TextStyle} from 'react-native';

export const colors = {
  // Surfaces, from the deepest to the closest to the eye
  background: '#0D0E12', // "Encre": screens
  surface: '#16171D', // cards, bars
  surfaceRaised: '#1E2028', // sheets, dialogs, menus
  surfaceHighlight: '#272A34', // inputs, pressed rows
  border: '#2C2F3A',

  // Text
  textPrimary: '#F5F5F7',
  textSecondary: '#A3A6B3',
  textTertiary: '#7D8190', // still 4.5:1 on surface

  // Accent "Braise": the only call-to-action colour, also the video colour
  accent: '#FF6A3D',
  accentPressed: '#E5582D',
  accentSoft: 'rgba(255, 106, 61, 0.14)',
  onAccent: '#0D0E12', // dark text on the accent: 6.7:1 (white would be 2.8:1)

  // Category colour of the audio files
  audio: '#A592FF',
  audioSoft: 'rgba(165, 146, 255, 0.14)',

  // Category colours of the documents
  pdf: '#FF8A80',
  pdfSoft: 'rgba(255, 138, 128, 0.14)',
  document: '#6BB2FF',
  documentSoft: 'rgba(107, 178, 255, 0.14)',
  sheet: '#4CD99A',
  sheetSoft: 'rgba(76, 217, 154, 0.14)',
  slides: '#FFC25C',
  slidesSoft: 'rgba(255, 194, 92, 0.14)',

  // States
  danger: '#FF5A67',
  dangerSoft: 'rgba(255, 90, 103, 0.14)',
  success: '#3DD68C',

  // Layers
  scrim: 'rgba(5, 6, 8, 0.64)', // behind dialogs and sheets
  mediaOverlay: 'rgba(0, 0, 0, 0.45)', // over a video, behind its controls
  black: '#000000',
  white: '#FFFFFF',
} as const;

// 4-point grid
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 6, // badges
  md: 12, // cards, thumbnails, inputs
  lg: 16, // menus
  xl: 24, // dialogs, sheets
  pill: 999, // buttons, search bar
} as const;

// System font (Roboto / San Francisco): the hierarchy comes from size and weight
export const typography = {
  display: {fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5},
  title: {fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3},
  headline: {fontSize: 17, lineHeight: 22, fontWeight: '600'},
  body: {fontSize: 15, lineHeight: 21, fontWeight: '400'},
  bodyStrong: {fontSize: 15, lineHeight: 21, fontWeight: '600'},
  label: {fontSize: 13, lineHeight: 18, fontWeight: '600'},
  caption: {fontSize: 12, lineHeight: 16, fontWeight: '500'},
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

export const shadows = {
  raised: '0px 8px 24px rgba(0, 0, 0, 0.45)', // floating elements: mini player, toast
} as const;

export const motion = {
  fast: 150,
  normal: 250,
  pressedScale: 0.97, // what a pressed card shrinks to
} as const;

export const sizes = {
  touchTarget: 44, // minimum size of anything that can be pressed
  buttonHeight: 48,
  inputHeight: 48,
  icon: 24,
  iconSmall: 20,
} as const;

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.background,
    text: colors.textPrimary,
    border: colors.border,
    notification: colors.accent,
  },
};
