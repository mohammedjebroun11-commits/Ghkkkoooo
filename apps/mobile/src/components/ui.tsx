import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { Theme } from '@/theme';

export function Card({ children, style, th }: { children: React.ReactNode; style?: ViewStyle; th: Theme }) {
  return (
    <View style={[styles.card, { backgroundColor: th.card, borderColor: th.border }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ text, th }: { text: string; th: Theme }) {
  return <Text style={[styles.sectionTitle, { color: th.textDim }]}>{text}</Text>;
}

export function PrimaryButton({
  label, onPress, th, danger, small, disabled,
}: { label: string; onPress: () => void; th: Theme; danger?: boolean; small?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: danger ? th.danger : th.primary,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
          paddingVertical: small ? 10 : 16,
        },
      ]}
    >
      <Text style={[styles.btnText, { fontSize: small ? 14 : 17 }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label, active, onPress, th,
}: { label: string; active: boolean; onPress: () => void; th: Theme }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, { backgroundColor: active ? th.primary : th.card, borderColor: active ? th.primary : th.border }]}
    >
      <Text style={{ color: active ? '#fff' : th.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, value, onChange, th, keyboard }: {
  label: string; value: string; onChange: (v: string) => void; th: Theme; keyboard?: 'default' | 'numeric';
}) {
  return (
    <View style={styles.field}>
      <Text style={{ color: th.textDim, marginBottom: 6 }}>{label}</Text>
      <TextInput
        style={[styles.input, { backgroundColor: th.bg, color: th.text, borderColor: th.border }]}
        value={value}
        keyboardType={keyboard}
        onChangeText={onChange}
        placeholderTextColor={th.textDim}
      />
    </View>
  );
}

export function ProgressBar({ value, th, color }: { value: number; th: Theme; color?: string }) {
  return (
    <View style={[styles.track, { backgroundColor: th.border }]}>
      <View style={[styles.fill, { backgroundColor: color ?? th.accent, width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }]} />
    </View>
  );
}

export function Sparkline({ points, th, height }: { points: number[]; th: Theme; height: number }) {
  if (points.length < 2) {
    return <Text style={{ color: th.textDim, textAlign: 'center', padding: 12 }}>—</Text>;
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const w = 300;
  const coords = points
    .map((p, i) => `${(i / (points.length - 1)) * w},${height - 8 - ((p - min) / span) * (height - 16)}`)
    .join(' ');
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`}>
      <Polyline points={coords} fill="none" stroke={th.accent} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 16, marginVertical: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.5, marginTop: 16, marginBottom: 4, textTransform: 'uppercase' },
  btn: { borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginVertical: 6 },
  btnText: { color: '#fff', fontWeight: '800' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, marginRight: 8, marginBottom: 8 },
  field: { marginVertical: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  track: { height: 10, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
});
