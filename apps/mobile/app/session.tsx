import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { exerciseById, lessonById, swapExercise, Exercise } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { todayStr, useStore } from '@/store';
import { Card, PrimaryButton } from '@/components/ui';

interface Item {
  exercise: Exercise;
  doneSets: number;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function Session() {
  const { day, exercise: singleExercise, note } = useLocalSearchParams<{
    day?: string; exercise?: string; note?: string;
  }>();
  const router = useRouter();
  const { th } = useUi();
  const profile = useStore((s) => s.profile);
  const plan = useStore((s) => s.plan);
  const logSession = useStore((s) => s.logSession);

  const [items, setItems] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  const [repsInput, setRepsInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [painOpen, setPainOpen] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const startedAt = useRef(Date.now());
  const painCount = useRef(0);
  const elapsedMin = useRef(0);

  const plannedDay = useMemo(() => plan?.days.find((d) => d.day === Number(day)), [plan, day]);

  useEffect(() => {
    const list: Exercise[] = [];
    if (plannedDay) {
      for (const id of plannedDay.exerciseIds) {
        const e = exerciseById(id);
        if (e) list.push(e);
      }
      for (const lid of plannedDay.lessonIds) {
        const l = lessonById(lid);
        if (l) list.push({ ...exerciseById('shadowbox')!, nameAr: `${l.nameAr} (درس)`, nameEn: l.nameEn });
      }
    } else if (singleExercise) {
      const e = exerciseById(singleExercise);
      if (e) list.push(e);
    }
    setItems(list.map((ex) => ({ exercise: ex, doneSets: 0 })));
  }, [plannedDay, singleExercise]);

  const current = items[idx];
  const totalSets = items.reduce((a, i) => a + i.exercise.prescription.sets, 0);
  const doneSets = items.reduce((a, i) => a + i.doneSets, 0);

  useEffect(() => {
    if (!running || phase === 'done') return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, phase]);

  const finishSession = useCallback(() => {
    elapsedMin.current = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    if (!items.length) { router.back(); return; }
    logSession({
      id: `s_${Date.now()}`,
      date: todayStr(),
      planId: plan?.id,
      day: plannedDay?.day,
      kind: plannedDay?.kind === 'combat' ? 'combat' : 'gym',
      title: note || plannedDay?.titleAr || items[0].exercise.nameAr,
      minutes: elapsedMin.current,
      sets: items.flatMap((i) =>
        Array.from({ length: i.doneSets }, (_, k) => ({
          exerciseId: i.exercise.id, set: k + 1,
          reps: i.exercise.prescription.type === 'reps' ? i.exercise.prescription.value : undefined,
          seconds: i.exercise.prescription.type === 'time' ? i.exercise.prescription.value : undefined,
        }))
      ),
      rpe: 6,
      painReported: painCount.current > 0,
    });
    setPhase('done');
  }, [items, plan, plannedDay, logSession, router, note]);

  const nextSet = () => {
    if (!current) return;
    const it = [...items];
    it[idx] = { ...it[idx], doneSets: it[idx].doneSets + 1 };
    setItems(it);
    if (it[idx].doneSets + 1 >= current.exercise.prescription.sets) {
      if (idx + 1 >= items.length) { finishSession(); return; }
      setIdx(idx + 1);
      setPhase('work');
    } else {
      setPhase('rest');
    }
    setSeconds(0);
  };

  useEffect(() => {
    if (phase === 'rest' && seconds >= current?.exercise.prescription.restSec) {
      setPhase('work');
      setSeconds(0);
    }
  }, [phase, seconds, current]);

  const doSwap = () => {
    if (!profile || !current) return;
    const alt = swapExercise(current.exercise, profile);
    if (!alt) {
      Alert.alert('لا يوجد بديل مناسب بمعداتك الحالية', 'جرّب تمريناً آخر أو عدّل معداتك في الإعدادات.');
      return;
    }
    const it = [...items];
    it[idx] = { ...it[idx], exercise: alt };
    setItems(it);
    setSwapping(false);
  };

  if (phase === 'done') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={styles.wrap}>
        <Text style={{ fontSize: 64 }}>🎉</Text>
        <Text style={{ color: th.text, fontSize: 26, fontWeight: '900' }}>أحسنت! جلسة مكتملة</Text>
        <Text style={{ color: th.textDim, marginVertical: 8 }}>المدة: {elapsedMin.current} دقيقة · المجموعات: {doneSets}/{totalSets}</Text>
        {painCount.current > 0 && (
          <Card th={th} style={{ borderColor: th.danger }}>
            <Text style={{ color: th.danger, fontWeight: '800' }}>سجّلت أثناء الجلسة {painCount.current}× ألماً.</Text>
            <Text style={{ color: th.text, marginTop: 4, lineHeight: 20 }}>إذا استمر الألم بعد الجلسة أو تكرر، استشر مختصاً. لا تعتمد على هذا التطبيق في التشخيص.</Text>
          </Card>
        )}
        <PrimaryButton th={th} label="عودة للرئيسية" onPress={() => router.replace('/(tabs)/dashboard')} />
      </ScrollView>
    );
  }

  if (!current) {
    return (
      <View style={[styles.wrap, { backgroundColor: th.bg, flex: 1 }]}>
        <Text style={{ color: th.text, fontSize: 18 }}>لا يوجد تمرين محدد.</Text>
        <PrimaryButton th={th} label="عودة" onPress={() => router.back()} />
      </View>
    );
  }

  const restRemaining = Math.max(0, current.exercise.prescription.restSec - seconds);
  const isTimed = current.exercise.prescription.type === 'time';
  const workRemaining = Math.max(0, current.exercise.prescription.value - seconds);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
      <View style={styles.topRow}>
        <Text style={{ color: th.textDim, fontWeight: '700' }}>{idx + 1}/{items.length} · {doneSets}/{totalSets} مجموعات</Text>
        <Text style={{ color: th.textDim, fontWeight: '700' }}>{fmt(seconds)}</Text>
      </View>

      <Card th={th}>
        <Text style={{ color: th.text, fontSize: 24, fontWeight: '900' }}>{current.exercise.nameAr}</Text>
        <Text style={{ color: th.textDim, marginBottom: 8 }}>{current.exercise.nameEn}</Text>

        {phase === 'rest' ? (
          <>
            <Text style={{ color: th.accent, fontSize: 46, fontWeight: '900', textAlign: 'center' }}>{fmt(restRemaining)}</Text>
            <Text style={{ color: th.textDim, textAlign: 'center', marginBottom: 8 }}>راحة — تنفس، ورشف ماء</Text>
            <PrimaryButton th={th} small label="تخطي الراحة" onPress={() => { setPhase('work'); setSeconds(0); }} />
          </>
        ) : (
          <>
            {isTimed ? (
              <Text style={{ color: th.primary, fontSize: 46, fontWeight: '900', textAlign: 'center' }}>{fmt(workRemaining)}</Text>
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Text style={{ color: th.primary, fontSize: 40, fontWeight: '900' }}>
                  {current.exercise.prescription.sets - current.doneSets} × {current.exercise.prescription.value}
                </Text>
                <View style={styles.logRow}>
                  <TextInput style={[styles.logInput, { borderColor: th.border, color: th.text, backgroundColor: th.bg }]}
                    placeholder="تكرارات فعلية" placeholderTextColor={th.textDim} keyboardType="numeric" value={repsInput} onChangeText={setRepsInput} />
                  <TextInput style={[styles.logInput, { borderColor: th.border, color: th.text, backgroundColor: th.bg }]}
                    placeholder="وزن (كغ)" placeholderTextColor={th.textDim} keyboardType="numeric" value={weightInput} onChangeText={setWeightInput} />
                </View>
              </View>
            )}
            <View style={styles.btnRow}>
              <PrimaryButton th={th} small label={running ? 'إيقاف مؤقت' : 'استئناف'} onPress={() => setRunning(!running)} />
              <PrimaryButton th={th} small label={current.doneSets + 1 >= current.exercise.prescription.sets ? 'التمرين التالي' : 'تم ✓'} onPress={nextSet} />
            </View>
            <View style={styles.btnRow}>
              <PrimaryButton th={th} small danger label="أشعر بألم" onPress={() => {
                painCount.current++;
                setPainOpen(true);
                setRunning(false);
              }} />
              <PrimaryButton th={th} small label="استبدال الحركة" onPress={() => setSwapping(true)} />
            </View>
          </>
        )}
      </Card>

      <Card th={th}>
        <Text style={{ color: th.textDim, lineHeight: 22 }}>{current.exercise.instructionsAr}</Text>
        {current.exercise.mistakesAr.slice(0, 2).map((m, i) => (
          <Text key={i} style={{ color: th.textDim, marginTop: 4, fontSize: 13 }}>❌ {m}</Text>
        ))}
      </Card>

      <PrimaryButton th={th} small label="إنهاء الجلسة الآن" onPress={finishSession} />

      <Modal transparent visible={painOpen} animationType="fade">
        <View style={styles.modalBg}>
          <Card th={th} style={{ width: '88%' }}>
            <Text style={{ color: th.danger, fontSize: 20, fontWeight: '900' }}>أوقف المجموعة</Text>
            <Text style={{ color: th.text, lineHeight: 24, marginTop: 8 }}>
              الألم إشارة لا تحدٍّ. أوقف التمرين فوراً، رطب جسمك، وقيّم الألم. إن كان حاداً أو مستمراً، توقف عن التدريب اليوم واستشر مختصاً. هذا التطبيق لا يقدم تشخيصاً طبياً.
            </Text>
            <View style={styles.btnRow}>
              <PrimaryButton th={th} small danger label="إنهاء الجلسة" onPress={() => { setPainOpen(false); finishSession(); }} />
              <PrimaryButton th={th} small label="متابعة بحذر" onPress={() => setPainOpen(false)} />
            </View>
          </Card>
        </View>
      </Modal>

      <Modal transparent visible={swapping} animationType="fade">
        <View style={styles.modalBg}>
          <Card th={th} style={{ width: '88%' }}>
            <Text style={{ color: th.text, fontWeight: '900', fontSize: 18 }}>استبدال الحركة</Text>
            <Text style={{ color: th.textDim, marginVertical: 6 }}>سنختار بديلاً بنفس النوع والمستوى وبمعداتك المتاحة.</Text>
            <PrimaryButton th={th} small label="استبدال" onPress={doSwap} />
            <PrimaryButton th={th} small label="إلغاء" onPress={() => setSwapping(false)} />
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  logRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  logInput: { borderWidth: 1, borderRadius: 10, padding: 10, minWidth: 110, textAlign: 'center' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
});
