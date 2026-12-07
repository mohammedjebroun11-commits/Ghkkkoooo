import React, { useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { exerciseById, MUSCLES_AR } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { Card, PrimaryButton, SectionTitle } from '@/components/ui';
import { OedbExercise, searchOedb } from '@/lib/oedb';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { th } = useUi();
  const e = exerciseById(id);

  if (!e) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 20 }}>
        <Text style={{ color: th.text }}>التمرين غير موجود.</Text>
      </ScrollView>
    );
  }
  const easier = e.easierId ? exerciseById(e.easierId) : undefined;
  const harder = e.harderId ? exerciseById(e.harderId) : undefined;
  const levelAr = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }[e.level];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={{ color: th.text, fontSize: 26, fontWeight: '900' }}>{e.nameAr}</Text>
      <Text style={{ color: th.textDim, marginBottom: 10 }}>{e.nameEn}</Text>

      <Card th={th}>
        <Text style={{ color: th.text, fontWeight: '700' }}>
          {e.prescription.sets} مجموعات × {e.prescription.type === 'reps' ? `${e.prescription.value} تكرار` : `${e.prescription.value} ثانية`} · راحة {e.prescription.restSec}ث
        </Text>
        <Text style={{ color: th.textDim, marginTop: 4 }}>
          {t2('target_muscles')}: {e.muscles.map((m) => MUSCLES_AR[m] ?? m).join('، ')} · {levelAr}
        </Text>
      </Card>

      <SectionTitle text={t2('how_to')} th={th} />
      <Card th={th}><Text style={{ color: th.text, lineHeight: 24 }}>{e.instructionsAr}</Text></Card>

      <SectionTitle text={t2('common_mistakes')} th={th} />
      <Card th={th}>
        {e.mistakesAr.map((m, i) => (
          <Text key={i} style={{ color: th.text, lineHeight: 26 }}>❌ {m}</Text>
        ))}
      </Card>

      {e.warning && (
        <Card th={th} style={{ borderColor: th.danger }}>
          <Text style={{ color: th.danger, fontWeight: '800' }}>⚠️ تحذير سلامة</Text>
          <Text style={{ color: th.text, marginTop: 4, lineHeight: 22 }}>{e.warning}</Text>
        </Card>
      )}

      <SectionTitle text="بدائل / Alternatives" th={th} />
      <View style={styles.altRow}>
        {easier && (
          <Pressable style={[styles.alt, { backgroundColor: th.card, borderColor: th.border }]} onPress={() => router.setParams({ id: easier.id })}>
            <Text style={{ color: th.accent, fontWeight: '800' }}>⬇️ أسهل</Text>
            <Text style={{ color: th.text }}>{easier.nameAr}</Text>
          </Pressable>
        )}
        {harder && (
          <Pressable style={[styles.alt, { backgroundColor: th.card, borderColor: th.border }]} onPress={() => router.setParams({ id: harder.id })}>
            <Text style={{ color: th.primary, fontWeight: '800' }}>⬆️ أصعب</Text>
            <Text style={{ color: th.text }}>{harder.nameAr}</Text>
          </Pressable>
        )}
      </View>

      <OedbMedia nameEn={e.nameEn} th={th} />


      <PrimaryButton th={th} label="ابدأ جلسة هذا التمرين" onPress={() => router.push({ pathname: '/session', params: { exercise: e.id } })} />
      <PrimaryButton th={th} small label="🎥 تحليل الحركة بالكاميرا (تجريبي)" onPress={() => {
        const m = e.id === 'squat' || e.id === 'squat_goblet' ? 'squat' : e.id === 'pushup' ? 'pushup' : 'curl';
        router.push({ pathname: '/pose', params: { mode: m } });
      }} />
    </ScrollView>
  );
}

function OedbMedia({ nameEn, th }: { nameEn: string; th: ReturnType<typeof useUi>['th'] }) {
  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'done'; items: OedbExercise[] }
  >({ status: 'idle' });

  return (
    <Card th={th}>
      <Pressable
        disabled={state.status === 'loading'}
        onPress={async () => {
          if (state.status === 'done') { setState({ status: 'idle' }); return; }
          setState({ status: 'loading' });
          try {
            const items = await searchOedb(nameEn);
            setState({ status: 'done', items });
          } catch {
            setState({ status: 'error' });
          }
        }}
      >
        <Text style={{ color: th.accent, fontWeight: '800' }}>
          {state.status === 'done' ? '🎬 إخفاء الوسائط التعليمية' : '🎬 فيديو/صور تعليمية (open-exercise-db)'}
        </Text>
      </Pressable>
      {state.status === 'loading' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <ActivityIndicator color={th.accent} size="small" />
          <Text style={{ color: th.textDim }}>جارِ البحث…</Text>
        </View>
      )}
      {state.status === 'error' && (
        <Text style={{ color: th.danger, marginTop: 10 }}>تعذّر الوصول للوسائط — تحقق من الاتصال.</Text>
      )}
      {state.status === 'done' && state.items.length === 0 && (
        <Text style={{ color: th.textDim, marginTop: 10 }}>لا توجد وسائط مطابقة لهذا التمرين.</Text>
      )}
      {state.status === 'done' && state.items.map((x) => (
        <View key={x.id} style={{ marginTop: 12 }}>
          <Text style={{ color: th.text, fontWeight: '700' }}>{x.name}</Text>
          {x.images.slice(0, 2).map((uri) => (
            <Image
              key={uri}
              source={{ uri }}
              style={{ width: '100%', height: 190, borderRadius: 12, marginTop: 8, backgroundColor: th.bg }}
              resizeMode="cover"
              accessibilityLabel={'صورة توضيحية لتمرين ' + x.name}
            />
          ))}
          {x.videos.map((uri) => (
            <Pressable key={uri} onPress={() => Linking.openURL(uri)}>
              <Text style={{ color: th.primary, marginTop: 8 }}>▶️ مشاهدة الفيديو</Text>
            </Pressable>
          ))}
          {!!x.description && <Text style={{ color: th.textDim, marginTop: 6, lineHeight: 20 }}>{x.description}</Text>}
        </View>
      ))}
      <Text style={{ color: th.textDim, fontSize: 11, marginTop: 10 }}>
        المصدر: open-exercise-db — الشيفرة MIT، البيانات CC0. المحتوى تعليمي فقط، توقف فورًا عند الألم.
      </Text>
    </Card>
  );
}

function t2(key: string) {
  const map: Record<string, string> = {
    target_muscles: 'العضلات المستهدفة', how_to: 'طريقة الأداء', common_mistakes: 'الأخطاء الشائعة',
  };
  return map[key] ?? key;
}

const styles = StyleSheet.create({
  altRow: { flexDirection: 'row', gap: 10 },
  alt: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12 },
});
