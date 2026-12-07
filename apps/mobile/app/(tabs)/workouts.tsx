import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { COMBAT_SECTIONS, EXERCISES, lessonsBySection, MUSCLES_AR } from '@fitcombat/shared';
import { searchWgerExercises, WgerExercise } from '@/lib/external';
import { ActivityIndicator } from 'react-native';
import { useUi } from '@/ui-context';
import { Card, Chip, PrimaryButton, SectionTitle } from '@/components/ui';

const MUSCLES = ['chest', 'back', 'legs', 'core', 'shoulders', 'arms'];
const CATS = [
  { id: 'all', ar: 'الكل' },
  { id: 'strength', ar: 'قوة' },
  { id: 'cardio', ar: 'كارديو' },
  { id: 'combat', ar: 'قتالي' },
  { id: 'core', ar: 'بطن' },
  { id: 'mobility', ar: 'مرونة' },
];
const LEVELS = ['beginner', 'intermediate', 'advanced'];

export default function Workouts() {
  const router = useRouter();
  const { th } = useUi();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [cat, setCat] = useState('all');
  const [level, setLevel] = useState('all');
  const [wgerResults, setWgerResults] = useState<WgerExercise[] | null>(null);
  const [wgerBusy, setWgerBusy] = useState(false);
  const [wgerErr, setWgerErr] = useState('');

  const filtered = useMemo(() => EXERCISES.filter((e) => {
    if (query && !(e.nameAr.includes(query) || e.nameEn.toLowerCase().includes(query.toLowerCase()))) return false;
    if (cat !== 'all' && e.category !== cat) return false;
    if (level !== 'all' && e.level !== level) return false;
    if (muscle !== 'all' && !e.muscles.some((m) => m.includes(muscle) || (muscle === 'legs' && ['quads', 'hamstrings', 'calves', 'glutes'].includes(m)) || (muscle === 'arms' && ['biceps', 'triceps'].includes(m)))) return false;
    return true;
  }), [query, muscle, cat, level]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <SectionTitle text="🥊 الفنون القتالية / Combat arts" th={th} />
      <View style={styles.grid}>
        {COMBAT_SECTIONS.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => router.push(`/combat/${s.id}`)}
            style={[styles.sectionCard, { backgroundColor: th.card, borderColor: th.border }]}
          >
            <Text style={{ fontSize: 30 }}>{s.emoji}</Text>
            <Text style={{ color: th.text, fontWeight: '800', marginTop: 4 }}>{s.nameAr}</Text>
            <Text style={{ color: th.textDim, fontSize: 12 }}>{s.nameEn} · {lessonsBySection(s.id).length} دروس</Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle text="💪 مكتبة التمارين / Exercise library" th={th} />
      <Card th={th}>
        <TextInput
          style={[styles.search, { backgroundColor: th.bg, color: th.text, borderColor: th.border }]}
          placeholder="ابحث: ضغط، squat، deadlift…"
          placeholderTextColor={th.textDim}
          value={query}
          onChangeText={setQuery}
        />
        <View style={styles.chips}>
          {CATS.map((c) => <Chip key={c.id} th={th} label={c.ar} active={cat === c.id} onPress={() => setCat(c.id)} />)}
        </View>
        <View style={styles.chips}>
          {MUSCLES.map((m) => <Chip key={m} th={th} label={m === 'all' ? 'كل العضلات' : MUSCLES_AR[m] ?? m} active={muscle === m} onPress={() => setMuscle(m)} />)}
        </View>
        <View style={styles.chips}>
          {LEVELS.map((l, i) => <Chip key={l} th={th} label={['مبتدئ', 'متوسط', 'متقدم'][i]} active={level === l} onPress={() => setLevel(l)} />)}
        </View>
      </Card>

      {filtered.map((e) => (
        <Pressable key={e.id} onPress={() => router.push(`/exercise/${e.id}`)}>
          <Card th={th}>
            <View style={styles.rowBetween}>
              <Text style={{ color: th.text, fontWeight: '800', fontSize: 16 }}>{e.nameAr}</Text>
              <Text style={{ color: th.primary, fontWeight: '700', fontSize: 12 }}>
                {{ beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }[e.level]}
              </Text>
            </View>
            <Text style={{ color: th.textDim, marginTop: 2 }}>
              {e.nameEn} · {e.muscles.map((m) => MUSCLES_AR[m] ?? m).join('، ')}
            </Text>
            <Text style={{ color: th.textDim, marginTop: 4, fontSize: 12 }}>
              {e.prescription.sets} مجموعات × {e.prescription.type === 'reps' ? `${e.prescription.value} تكرار` : `${e.prescription.value} ثانية`}
            </Text>
          </Card>
        </Pressable>
      ))}
      {filtered.length === 0 && (
        <Card th={th}><Text style={{ color: th.textDim, textAlign: 'center' }}>لا نتائج مطابقة.</Text></Card>
      )}

      <Card th={th} style={{ marginTop: 12 }}>
        <Text style={{ color: th.text, fontWeight: '800' }}>استيراد تمارين مرجعية من wger (اختياري)</Text>
        <Text style={{ color: th.textDim, fontSize: 12, marginTop: 4 }}>
          بيانات الموقع wger.de (CC-BY-SA) تُجلب عند الطلب فقط ولا تُخزن بياناتك هناك.
        </Text>
        <PrimaryButton th={th} small label={wgerBusy ? '' : 'جلب تمارين "push up" من wger'} onPress={async () => {
          setWgerBusy(true); setWgerErr('');
          try { setWgerResults(await searchWgerExercises('push up')); }
          catch { setWgerErr('تعذر الاتصال بـ wger.'); }
          finally { setWgerBusy(false); }
        }} />
        {wgerBusy && <ActivityIndicator color={th.primary} />}
        {!!wgerErr && <Text style={{ color: th.danger, marginTop: 6, fontSize: 12 }}>{wgerErr}</Text>}
        {(wgerResults ?? []).map((r) => (
          <View key={r.id} style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: th.border }}>
            <Text style={{ color: th.text, fontWeight: '700' }}>{r.name}</Text>
            {!!r.description && <Text style={{ color: th.textDim, fontSize: 12, lineHeight: 18 }}>{r.description}</Text>}
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectionCard: { width: '47%', borderRadius: 18, borderWidth: 1, padding: 14, flexGrow: 1 },
  search: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
