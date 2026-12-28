export const colors = {
  canvas: '#09090B',
  surface: '#18181B',
  raised: '#232329',
  pressed: '#303038',
  border: '#34343C',
  control: '#71717A',
  controlOnTint: '#82828D',
  scrim: 'rgba(0,0,0,0.6)',
  errorPressed: '#F05267',
  text: '#FFFFFF',
  muted: '#A1A1AA',
  blue: '#3B82F6',
  bluePressed: '#3779E6',
  blueLight: '#60A5FA',
  blueSubtle: '#172A46',
  success: '#4ADE80',
  successBg: '#153526',
  error: '#FF667A',
  objective: '#C4B5FD',
  objectiveBg: '#302640',
};

export const fonts = {
  display: 'Montserrat_800ExtraBold',
  title: 'Montserrat_700Bold',
  card: 'Montserrat_600SemiBold',
  caption: 'Inter_500Medium',
  body: 'Inter_400Regular',
  label: 'Inter_600SemiBold',
  metric: 'Inter_700Bold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, section: 24, block: 32 };
export const radius = { small: 8, button: 12, card: 16, sheet: 24 };
export const size = { touch: 48, control: 52, training: 56, content: 720 };
export const motion = { feedback: 160, expand: 200, screen: 240 };

export const type = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  h1: { fontFamily: fonts.title, fontSize: 32, lineHeight: 36, letterSpacing: -0.6 },
  h2: { fontFamily: fonts.title, fontSize: 26, lineHeight: 30, letterSpacing: -0.4 },
  h3: { fontFamily: fonts.card, fontSize: 22, lineHeight: 26 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.label, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fonts.label, fontSize: 16, lineHeight: 20 },
  caption: { fontFamily: fonts.caption, fontSize: 12, lineHeight: 16 },
  largeMetric: { fontFamily: fonts.metric, fontSize: 40, lineHeight: 44 },
  metric: { fontFamily: fonts.label, fontSize: 20, lineHeight: 26 },
  table: { fontFamily: fonts.label, fontSize: 16, lineHeight: 22 },
};
