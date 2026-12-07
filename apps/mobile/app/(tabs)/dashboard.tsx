import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { bmi, bmiCategory, exerciseById, lessonById, targets } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { todayStr, useStore } from '@/store';
import { Card, PrimaryButton, ProgressBar, SectionTitle } from '@/components/ui';

export default function Dashboard() {
  const router = useRouter();
  const { th, t } = useUi();
  const profile = useStore((s) => s.profile);
  const plan = useStore((s) => s.plan);
  const sessions = useStore((s) => s.sessions);
  const settings = useStore((s) => s.settings);

  if (!profile) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 20 }}>
        <Card th={th}>
          <Text style={{ color: th.text, fontSize: 17, lineHeight: 24 }}>أكمل الاستبيان لننشئ خطتك الشخصية.</Text>
          <PrimaryButton th={th} label="ابدأ الاستبيان" onPress={() => router.push('/onboarding')} />
        </Card>
      </ScrollView>
    );
  }

  const jsDay = new Date().getDay();
  const dayIdx = ((jsDay + 6) % 7) + 1; // 1=Monday..7=Sunday
  const today = plan?.days.find((d) => d.day === dayIdx) ?? null;
  const todayLog = sessions.find((s) => s.date === todayStr());
  const doneThisWeek = sessions.filter((s) => {
    const d = new Date(s.date);
    const diff = (Date.now() - d.getTime()) / 86400000;
    return diff <= 7;
  }).length;
  const progress = plan ? Math.min(1, doneThisWeek / Math.max(1, plan.profile.daysPerWeek)) : 0;
  const bmiVal = bmi(profile.weightKg, profile.heightCm);
  const cat = bmiCategory(bmiVal);
  const tg = targets(profile, profile.daysPerWeek >= 5 ? 'high' : profile.daysPerWeek >= 3 ? 'moderate' : 'light');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={{ color: th.text, fontSize: 24, fontWeight: '900' }}>
        {t('welcome')}{profile.name ? `، ${profile.name}` : ''} 👋
      </Text>
      <Text style={{ color: th.textDim, marginBottom: 8 }}>
        {t('safety_first')}
      </Text>

      <SectionTitle text={t('today_workout')} th={th} />
      <Card th={th}>
        {today ? (
          <>
            <Text style={{ color: th.text, fontSize: 19, fontWeight: '800' }}>
              {today.kind === 'rest' ? `🌙 ${t('rest_day')}` : today.kind === 'combat' ? `🥊 ${today.titleAr}` : `💪 ${today.titleAr}`}
            </Text>
            <Text style={{ color: th.textDim, marginVertical: 4 }}>{today.minutes} {t('minutes')}</Text>
            <PrimaryButton
              th={th}
              label={todayLog ? `${t('done')} ✓ · ${t('session')} جديد` : t('start')}
              small={today.kind === 'rest'}
              onPress={() => router.push({ pathname: '/session', params: { day: String(today.day) } })}
            />
          </>
        ) : (
          <>
            <Text style={{ color: th.text }}>لا توجد خطة بعد.</Text>
            <PrimaryButton th={th} label="إنشاء خطة" onPress={() => router.push('/onboarding')} />
          </>
        )}
      </Card>

      <SectionTitle text={t('completion')} th={th} />
      <Card th={th}>
        <View style={styles.rowBetween}>
          <Text style={{ color: th.text, fontWeight: '700' }}>{t('week')}: {doneThisWeek}/{plan?.profile.daysPerWeek ?? '-'}</Text>
          <Text style={{ color: th.accent, fontWeight: '900' }}>{Math.round(progress * 100)}%</Text>
        </View>
        <ProgressBar value={progress} th={th} />
      </Card>

      <SectionTitle text={t('my_path')} th={th} />
      <Card th={th}>
        <Text style={{ color: th.textDim, lineHeight: 22 }}>
          المستوى: {t(profile.level)} · الهدف: {goalAr[profile.goal] ?? profile.goal} · المكان: {placeAr[profile.place] ?? profile.place}
        </Text>
        <Text style={{ color: th.text, marginTop: 8 }}>
          {t('bmi')}: {bmiVal} — {cat.labelAr}
        </Text>
        <Text style={{ color: th.textDim, fontSize: 12, marginTop: 2 }}>
          مؤشر كتلة الجسم مؤشر عام فقط وليس تشخيصاً.
        </Text>
      </Card>

      <SectionTitle text={t('reminders')} th={th} />
      <Card th={th}>
        <Text style={{ color: th.text, lineHeight: 22 }}>
          {settings.reminderEnabled
            ? `✅ التذكير اليومي مفعّل على الساعة ${settings.reminderHour}:00 (لا تنبيهات من ${settings.quietFrom}:00 إلى ${settings.quietTo}:00)`
            : '🔕 التذكير اليومي موقوف — فعّله من الإعدادات بعد موافقتك.'}
        </Text>
      </Card>

      <SectionTitle text={t('achievements')} th={th} />
      <Card th={th}>
        <View style={styles.achRow}>
          <Text style={{ fontSize: 28 }}>{sessions.length >= 1 ? '🥉' : '⚪'}</Text>
          <Text style={{ fontSize: 28 }}>{sessions.length >= 5 ? '🥈' : '⚪'}</Text>
          <Text style={{ fontSize: 28 }}>{sessions.length >= 15 ? '🥇' : '⚪'}</Text>
          <Text style={{ fontSize: 28 }}>{sessions.length >= 30 ? '🏆' : '⚪'}</Text>
          <Text style={{ color: th.textDim, alignSelf: 'center', marginStart: 8 }}>جلسات: {sessions.length}</Text>
        </View>
      </Card>

      {today && today.kind === 'combat' && today.lessonIds.length > 0 && (
        <>
          <SectionTitle text="درس اليوم" th={th} />
          <Card th={th}>
            <Text style={{ color: th.text, fontWeight: '800' }}>{lessonById(today.lessonIds[0])?.nameAr}</Text>
            <Text style={{ color: th.textDim, marginTop: 4 }}>{lessonById(today.lessonIds[0])?.summaryAr}</Text>
            <PrimaryButton th={th} small label="افتح الدرس" onPress={() => router.push(`/combat/${today.sectionId}`)} />
          </Card>
        </>
      )}

      {!settings.premium && (
        <Card th={th} style={{ marginTop: 12 }}>
          <Text style={{ color: th.textDim, textAlign: 'center', fontSize: 12 }}>إعلان (الخطة المجانية) — لن تظهر الإعلانات أبداً أثناء التمرين</Text>
        </Card>
      )}
      <Text style={{ color: th.textDim, fontSize: 11, textAlign: 'center', marginTop: 12 }}>
        أهداف التغذية التقديرية: {tg.kcal} كالوري · بروتين {tg.protein}غ (تُضبط اختيارياً من قسم التغذية)
      </Text>
      <Text style={{ color: th.textDim, fontSize: 11, textAlign: 'center', marginTop: 4 }}>
        {t('not_medical')}
      </Text>
    </ScrollView>
  );
}

const goalAr: Record<string, string> = {
  muscle_gain: 'بناء العضلات', fat_loss: 'خفض الدهون', recomp: 'إعادة تكوين الجسم', endurance: 'التحمل', combat_skill: 'مهارات قتالية',
};
const placeAr: Record<string, string> = { home: 'منزل', gym: 'نادي', outdoor: 'خارجي' };

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  achRow: { flexDirection: 'row', gap: 10 },
});
