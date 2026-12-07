import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { EXERCISES, Goal, generatePlan } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { useStore } from '@/store';
import { Card, Chip, Field, PrimaryButton, SectionTitle } from '@/components/ui';

const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
const GOALS: Goal[] = ['muscle_gain', 'fat_loss', 'recomp', 'endurance', 'combat_skill'];
const SPORTS = ['boxing', 'kickboxing', 'muay_thai', 'self_defense', 'combat_fitness'];
const EQUIP = ['none', 'dumbbells', 'bands', 'pullup_bar', 'heavy_bag', 'full_gym'];
const PLACES = ['home', 'gym', 'outdoor'] as const;

export default function Onboarding() {
  const router = useRouter();
  const { th } = useUi();
  const { saveProfile, setPlan, healthConsent, profile } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name ?? '');
  const [age, setAge] = useState(String(profile?.age ?? 25));
  const [sex, setSex] = useState(profile?.sex ?? 'unspecified');
  const [hCm, setHCm] = useState(String(profile?.heightCm ?? 172));
  const [wKg, setWKg] = useState(String(profile?.weightKg ?? 72));
  const [level, setLevel] = useState(profile?.level ?? 'beginner');
  const [goal, setGoal] = useState<Goal>(profile?.goal ?? 'recomp');
  const [sports, setSports] = useState<string[]>(profile?.sports ?? ['boxing']);
  const [days, setDays] = useState(String(profile?.daysPerWeek ?? 4));
  const [minutes, setMinutes] = useState(String(profile?.sessionMinutes ?? 45));
  const [place, setPlace] = useState(profile?.place ?? 'home');
  const [equipment, setEquipment] = useState<string[]>(profile?.equipment ?? ['none']);
  const [injuries, setInjuries] = useState(profile?.injuries ?? '');
  const [consent, setConsent] = useState(healthConsent);

  const toggle = (arr: string[], v: string, set: (x: string[]) => void) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const finish = () => {
    const p = {
      name, age: Number(age) || 25, sex: sex as never, heightCm: Number(hCm) || 170,
      weightKg: Number(wKg) || 70, level: level as never, goal, sports: sports as never,
      daysPerWeek: Math.min(6, Math.max(1, Number(days) || 3)),
      sessionMinutes: Math.min(120, Math.max(15, Number(minutes) || 45)),
      place: place as never, equipment: equipment as never, injuries: injuries || undefined,
    };
    saveProfile(p, consent);
    setPlan(generatePlan(p));
    useStore.getState().setOnboarded(true);
    router.replace('/(tabs)/dashboard');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
      <Text style={[styles.step, { color: th.primary }]}>{step + 1} / 4</Text>

      {step === 0 && (
        <>
          <SectionTitle text="معلوماتك الأساسية / Basics" th={th} />
          <Card th={th}>
            <Field label="الاسم / Name" value={name} onChange={setName} th={th} />
            <Field label="العمر / Age" value={age} onChange={setAge} th={th} keyboard="numeric" />
            <View style={styles.row}>
              {(['male', 'female', 'unspecified'] as const).map((s) => (
                <Chip key={s} th={th} active={sex === s} onPress={() => setSex(s)}
                  label={{ male: 'ذكر', female: 'أنثى', unspecified: 'أفضل عدم الإجابة' }[s]} />
              ))}
            </View>
            <Field label="الطول (سم) / Height" value={hCm} onChange={setHCm} th={th} keyboard="numeric" />
            <Field label="الوزن (كغ) / Weight" value={wKg} onChange={setWKg} th={th} keyboard="numeric" />
          </Card>
        </>
      )}

      {step === 1 && (
        <>
          <SectionTitle text="اللياقة والهدف / Level & goal" th={th} />
          <Card th={th}>
            <View style={styles.row}>
              {LEVELS.map((l) => (
                <Chip key={l} th={th} active={level === l} onPress={() => setLevel(l)}
                  label={{ beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }[l]} />
              ))}
            </View>
            <View style={styles.row}>
              {GOALS.map((g) => (
                <Chip key={g} th={th} active={goal === g} onPress={() => setGoal(g)}
                  label={{
                    muscle_gain: 'بناء عضلات', fat_loss: 'خفض دهون', recomp: 'إعادة تكوين',
                    endurance: 'تحمل', combat_skill: 'مهارات قتالية',
                  }[g]} />
              ))}
            </View>
            <View style={styles.row}>
              {SPORTS.map((s) => (
                <Chip key={s} th={th} active={sports.includes(s)} onPress={() => toggle(sports, s, setSports)}
                  label={{ boxing: 'ملاكمة 🥊', kickboxing: 'كيك بوكسينغ', muay_thai: 'مواي تاي', self_defense: 'دفاع عن النفس', combat_fitness: 'لياقة قتالية' }[s]!} />
              ))}
            </View>
          </Card>
        </>
      )}

      {step === 2 && (
        <>
          <SectionTitle text="الوقت والمكان والمعدات / Time, place & gear" th={th} />
          <Card th={th}>
            <Field label="أيام التدريب أسبوعياً (1-6)" value={days} onChange={setDays} th={th} keyboard="numeric" />
            <Field label="مدة الجلسة (دقيقة)" value={minutes} onChange={setMinutes} th={th} keyboard="numeric" />
            <View style={styles.row}>
              {PLACES.map((p) => (
                <Chip key={p} th={th} active={place === p} onPress={() => setPlace(p)}
                  label={{ home: 'منزل', gym: 'نادي', outdoor: 'خارجي' }[p]} />
              ))}
            </View>
            <View style={styles.row}>
              {EQUIP.map((e) => (
                <Chip key={e} th={th} active={equipment.includes(e)} onPress={() => toggle(equipment, e, setEquipment)}
                  label={{ none: 'بدون معدات', dumbbells: 'دمبل', bands: 'أحزمة مقاومة', pullup_bar: 'بار عقلة', heavy_bag: 'كيس ملاكمة', full_gym: 'نادي كامل' }[e]!} />
              ))}
            </View>
          </Card>
        </>
      )}

      {step === 3 && (
        <>
          <SectionTitle text="الصحة والخصوصية / Health & privacy" th={th} />
          <Card th={th}>
            <Field label="إصابات أو أمراض (اختياري)" value={injuries} onChange={setInjuries} th={th} />
            <Field label="أدوية (اختياري — لا يقدم التطبيق نصائح دوائية)" value="" onChange={() => {}} th={th} />
            <View style={styles.consentRow}>
              <Text style={{ color: th.text, flex: 1, lineHeight: 20 }}>
                أوافق على حفظ بياناتي الصحية على جهازي فقط، مع إمكانية تعديلها أو حذفها في أي وقت. لن تُستخدم هذه البيانات للإعلانات.
              </Text>
              <Switch value={consent} onValueChange={setConsent} trackColor={{ true: th.primary }} />
            </View>
            <Text style={{ color: th.textDim, fontSize: 12, lineHeight: 18 }}>
              تنبيه: هذا التطبيق لا يشخّص الأمراض ولا يستبدل الطبيب. إن كنت تعاني من حالة صحية، استشر مختصاً قبل البدء.
            </Text>
          </Card>
          <Text style={{ color: th.textDim, marginTop: 12 }}>
            سنقترح لك خطة أولية من {EXERCISES.length} تمرين جاهز في المكتبة + مناهج الفنون القتالية.
          </Text>
        </>
      )}

      <View style={styles.nav}>
        {step > 0 && <PrimaryButton th={th} small label="رجوع" onPress={() => setStep(step - 1)} />}
        {step < 3
          ? <PrimaryButton th={th} small label="التالي" onPress={() => setStep(step + 1)} />
          : <PrimaryButton th={th} small label={consent ? 'إنشاء خطتي' : 'متابعة بدون حفظ بيانات صحية'} onPress={finish} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  step: { fontWeight: '900', fontSize: 16, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 6 },
  nav: { marginTop: 16, gap: 8 },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 10 },
});
