import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { bmi, bmiCategory } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { todayStr, useStore } from '@/store';
import { Card, Field, PrimaryButton, SectionTitle, Sparkline } from '@/components/ui';

export default function ProgressPage() {
  const { th } = useUi();
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const weights = useStore((s) => s.weights);
  const addWeight = useStore((s) => s.addWeight);
  const [kg, setKg] = useState('');
  const [waist, setWaist] = useState('');

  const weightPoints = useMemo(() => [...weights].reverse().map((w) => w.kg), [weights]);
  const streak = useMemo(() => {
    const dates = new Set(sessions.map((s) => s.date));
    let n = 0;
    const d = new Date();
    while (dates.has(d.toISOString().slice(0, 10))) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }, [sessions]);

  const bmiVal = profile ? bmi(profile.weightKg, profile.heightCm) : 0;
  const cat = bmiCategory(bmiVal);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <SectionTitle text="⚖️ الوزن والقياسات" th={th} />
      <Card th={th}>
        <View style={styles.row}>
          <Field label="الوزن (كغ)" value={kg} onChange={setKg} th={th} keyboard="numeric" />
          <Field label="محيط الخصر (سم، اختياري)" value={waist} onChange={setWaist} th={th} keyboard="numeric" />
        </View>
        <PrimaryButton th={th} small label="حفظ القياس" onPress={() => {
          const v = Number(kg);
          if (!v || v < 20 || v > 400) return;
          addWeight({ date: todayStr(), kg: v, waistCm: Number(waist) || undefined });
          setKg(''); setWaist('');
        }} />
        {profile && (
          <Text style={{ color: th.textDim, marginTop: 10 }}>
            {t2('bmi')}: {bmiVal} — {cat.labelAr}
          </Text>
        )}
      </Card>

      <SectionTitle text="منحنى الوزن" th={th} />
      <Card th={th}>
        <Sparkline points={weightPoints} th={th} height={120} />
        {weights.length > 1 && (
          <Text style={{ color: th.textDim, textAlign: 'center' }}>
            التغير: {(weights[0].kg - weights[weights.length - 1].kg).toFixed(1)} كغ
          </Text>
        )}
      </Card>

      <SectionTitle text="🔥 الانتظام" th={th} />
      <Card th={th}>
        <Text style={{ color: th.text, fontSize: 30, fontWeight: '900' }}>{streak} 🔥</Text>
        <Text style={{ color: th.textDim }}>أيام متتالية</Text>
      </Card>

      <SectionTitle text="سجل التمارين" th={th} />
      {sessions.length === 0 && (
        <Card th={th}><Text style={{ color: th.textDim }}>لا جلسات مسجلة بعد.</Text></Card>
      )}
      {sessions.slice(0, 20).map((s) => (
        <Card key={s.id} th={th}>
          <View style={styles.rowBetween}>
            <Text style={{ color: th.text, fontWeight: '700' }}>{s.date} · {s.title}</Text>
            <Text style={{ color: th.textDim }}>{s.minutes} د</Text>
          </View>
          <Text style={{ color: th.textDim, fontSize: 12 }}>
            {s.sets.length} مجموعات{s.painReported ? ' · ⚠️ ألم مسجل' : ''}
          </Text>
        </Card>
      ))}
      <Text style={{ color: th.textDim, fontSize: 11, textAlign: 'center', marginTop: 12 }}>
        القياسات تُخزن محلياً على جهازك فقط، ويمكنك حذفها من الإعدادات في أي وقت.
      </Text>
    </ScrollView>
  );
}

function t2(k: string) { return k === 'bmi' ? 'مؤشر كتلة الجسم' : k; }

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
});
