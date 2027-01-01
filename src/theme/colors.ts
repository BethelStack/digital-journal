import { Platform } from 'react-native';

export const Colors = {
  // Airy warm-cream & soft-paper surfaces (inspired by editorial visual scrapbooks)
  background: '#FBF9F5',
  backgroundAlt: '#F2EEE7',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE6',
  border: '#E6E1D8',
  borderStrong: '#D3CCC0',

  // Soft pastel card tints for masonry variety (calm cream, stone, sage, blush)
  cardTints: [
    '#EFEAE1', // warm linen
    '#E7ECE5', // soft sage mist
    '#F3E6DE', // soft clay blush
    '#EAECEF', // soft stone blue
    '#F4EFE3', // butter cream
    '#E8E5DF', // pale pebble
  ],

  // Sage calm accents + dark ink pill active state
  sage: '#6E856B',
  sageDark: '#4D634A',
  sageSoft: '#E3EAE0',
  sageMuted: '#9BAF98',

  // Secondary warm tones
  sand: '#C9B393',
  terracotta: '#B9785C',
  terracottaSoft: '#F3E3DC',

  // Inks
  ink: '#1F231E',
  inkPill: '#1C2024',
  inkMuted: '#5C615A',
  inkSubtle: '#8C9089',
  white: '#FFFFFF',

  // Floating dock surface
  dockGlass: 'rgba(255, 255, 255, 0.88)',
  dockBorder: 'rgba(220, 214, 204, 0.85)',

  // Semantic
  danger: '#B5584A',
  dangerSoft: '#F8E7E4',
  shadow: '#2A261E',
} as const;

export const Fonts = {
  serif: Platform.select({
    ios: 'Georgia',
    android: 'serif',
    web: 'Georgia, "Times New Roman", serif',
    default: 'serif',
  }),
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  xxl: 34,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const MOOD_OPTIONS = [
  { key: 'peaceful', label: 'Peaceful', emoji: '🌿' },
  { key: 'grateful', label: 'Grateful', emoji: '☀️' },
  { key: 'joyful', label: 'Joyful', emoji: '✨' },
  { key: 'reflective', label: 'Reflective', emoji: '🌙' },
  { key: 'tired', label: 'Tired', emoji: '🍵' },
  { key: 'heavy', label: 'Heavy', emoji: '🌧️' },
  { key: 'hopeful', label: 'Hopeful', emoji: '🌱' },
] as const;

export type MoodKey = (typeof MOOD_OPTIONS)[number]['key'];
