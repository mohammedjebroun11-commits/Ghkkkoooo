export const palette = {
  navy: '#0f172a',
  navySoft: '#1e293b',
  purple: '#7c3aed',
  purpleSoft: '#8b5cf6',
  green: '#4ade80',
  greenDark: '#16a34a',
  white: '#ffffff',
  gray: '#94a3b8',
  danger: '#f87171',
  amber: '#fbbf24',
};

export const theme = (dark: boolean) => ({
  bg: dark ? palette.navy : '#f8fafc',
  card: dark ? palette.navySoft : palette.white,
  text: dark ? palette.white : '#0f172a',
  textDim: dark ? palette.gray : '#475569',
  primary: palette.purple,
  primarySoft: palette.purpleSoft,
  accent: palette.green,
  border: dark ? '#334155' : '#e2e8f0',
  danger: palette.danger,
});
export type Theme = ReturnType<typeof theme>;
