import React, { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { generatePlan, reviewWeek, weeklyStats } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { useStore } from '@/store';
import { Card, PrimaryButton, SectionTitle } from '@/components/ui';

interface Msg { role: 'user' | 'assistant'; content: string }

export default function Coach() {
  const { th } = useUi();
  const profile = useStore((s) => s.profile);
  const plan = useStore((s) => s.plan);
  const sessions = useStore((s) => s.sessions);
  const setPlan = useStore((s) => s.setPlan);
  const lastChange = useStore((s) => s.lastChange);
  const undoLastChange = useStore((s) => s.undoLastChange);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const scroller = useRef<ScrollView>(null);

  const apiUrl = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? process.env.EXPO_PUBLIC_API_URL ?? '';

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const next: Msg[] = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      if (apiUrl) {
        const res = await fetch(`${apiUrl}/api/coach/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: next.slice(-12), lang: 'ar' }),
        });
        const data = (await res.json()) as { reply?: string; notice?: string };
        setMessages([...next, { role: 'assistant', content: data.reply ?? 'تعذر الرد حالياً.' }]);
      } else {
        await new Promise((r) => setTimeout(r, 400));
        setMessages([...next, {
          role: 'assistant',
          content:
            'أنا المدرب المحلي (بدون خادم AI مُهيأ). نصائح سريعة:\n' +
            '• لإعادة إنشاء خطتك، اضغط زر «إعادة إنشاء الخطة» بالأعلى.\n' +
            '• التزم بالإحماء، وزد الأحمال تدريجياً 5-10% أسبوعياً.\n' +
            '• راحة 48 ساعة لنفس العضلة، ونوم 7-9 ساعات.\n' +
            '• توقف فوراً عند ألم حاد واستشر مختصاً — لا أشخّص ولا أتعامل مع الأدوية.\n' +
            'لتفعيل المدرب الذكي الكامل: شغّل الخادم واضبط EXPO_PUBLIC_API_URL.',
        }]);
      }
    } catch {
      setMessages([...next, { role: 'assistant', content: 'تعذر الاتصال بالخادم. ستعمل الميزات المحلية (الخطة، المراجعة الأسبوعية) دون اتصال.' }]);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: true }));
    }
  };

  const doWeeklyReview = () => {
    if (!plan) return;
    const weekLogs = sessions.slice(0, Math.max(2, plan.profile.daysPerWeek * 2));
    const stats = weeklyStats(weekLogs, plan);
    const change = reviewWeek(stats, plan);
    if (change) setPlan(change.after, change);
  };

  return (
    <ScrollView ref={scroller} style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <SectionTitle text="🗓️ الخطة والمراجعة الأسبوعية" th={th} />
      <Card th={th}>
        {plan ? (
          <>
            <Text style={{ color: th.text, fontWeight: '800' }}>خطتك: {plan.profile.daysPerWeek} أيام/أسبوع · هدف: {plan.profile.goal}</Text>
            {plan.days.map((d) => (
              <Text key={d.day} style={{ color: d.kind === 'rest' ? th.textDim : th.text, marginTop: 4, fontSize: 13 }}>
                {d.kind === 'rest' ? '😴' : d.kind === 'combat' ? '🥊' : '💪'} يوم {d.day}: {d.titleAr} ({d.minutes}د)
              </Text>
            ))}
            <View style={styles.row}>
              <PrimaryButton th={th} small label={regenerating ? '...' : 'إعادة إنشاء الخطة'} onPress={() => {
                if (!profile) return;
                setRegenerating(true);
                setTimeout(() => {
                  setPlan(generatePlan(profile, Date.now()));
                  setRegenerating(false);
                }, 300);
              }} />
              <PrimaryButton th={th} small label="مراجعة هذا الأسبوع" onPress={doWeeklyReview} />
            </View>
          </>
        ) : (
          <Text style={{ color: th.textDim }}>أكمل الاستبيان أولاً لتوليد خطة.</Text>
        )}
      </Card>

      {lastChange && (
        <Card th={th} style={{ borderColor: th.primary }}>
          <Text style={{ color: th.primary, fontWeight: '900' }}>🔁 تعديل تلقائي على خطتك</Text>
          <Text style={{ color: th.text, marginTop: 6, lineHeight: 22 }}>{lastChange.summaryAr}</Text>
          <Text style={{ color: th.textDim, marginTop: 4, fontSize: 12 }}>السبب: {lastChange.reasonAr}</Text>
          <PrimaryButton th={th} small label="↩️ تراجع عن التغيير" onPress={undoLastChange} />
        </Card>
      )}

      <SectionTitle text="🤖 محادثة المدرب الذكي" th={th} />
      <Card th={th}>
        <Text style={{ color: th.textDim, marginBottom: 8, lineHeight: 20 }}>
          يسأل بالعربية أو الإنجليزية. المدرب لا يشخّص الأمراض ولا يتدخل في الأدوية ولا يقدم وعوداً طبية.
        </Text>
        {messages.map((m, i) => (
          <View key={i} style={[styles.bubble, { backgroundColor: m.role === 'user' ? th.primary : th.bg, alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start' }]}>
            <Text style={{ color: m.role === 'user' ? '#fff' : th.text, lineHeight: 22 }}>{m.content}</Text>
          </View>
        ))}
        {messages.length === 0 && <Text style={{ color: th.textDim, textAlign: 'center', marginVertical: 12 }}>اكتب سؤالك…</Text>}
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { borderColor: th.border, color: th.text, backgroundColor: th.bg, flex: 1 }]}
            placeholder="مثال: خطة أسبوع للملاكمة للمبتدئين" placeholderTextColor={th.textDim}
            value={input} onChangeText={setInput} onSubmitEditing={send}
          />
          <PrimaryButton th={th} small label={busy ? '' : 'إرسال'} onPress={send} />
        </View>
        {busy && <ActivityIndicator color={th.primary} style={{ marginTop: 6 }} />}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15 },
  bubble: { borderRadius: 16, padding: 12, marginVertical: 4, maxWidth: '85%' },
});
