export const Colors = {
  // Warm cream surfaces
  background: '#F7F3EB',
  backgroundAlt: '#F0EAE0',
  surface: '#FFFDF8',
  surfaceMuted: '#EFEAE0',
  border: '#E2D9C8',
  borderStrong: '#CEC2AE',

  // Sage calm accents
  sage: '#6E856B',
  sageDark: '#51674E',
  sageSoft: '#E3EAE0',
  sageMuted: '#9BAF98',

  // Secondary warm tones
  sand: '#C9B393',
  terracotta: '#B9785C',
  terracottaSoft: '#F3E3DC',

  // Inks
  ink: '#2E312C',
  inkMuted: '#63685F',
  inkSubtle: '#8B9086',
  white: '#FFFFFF',

  // Semantic
  danger: '#B5584A',
  dangerSoft: '#F8E7E4',
  shadow: '#3B3427',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  xxl: 36,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 22,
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
