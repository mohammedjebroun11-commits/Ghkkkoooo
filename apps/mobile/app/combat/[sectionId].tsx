import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { COMBAT_SECTIONS, lessonsBySection } from '@fitcombat/shared';
import { useRouter } from 'expo-router';
import { useUi } from '@/ui-context';
import { Card, PrimaryButton, SectionTitle } from '@/components/ui';

const LEVEL_AR = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' } as const;

export default function CombatSectionPage() {
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>();
  const { th } = useUi();
  const router = useRouter();
  const section = COMBAT_SECTIONS.find((s) => s.id === sectionId);
  const lessons = sectionId ? lessonsBySection(sectionId) : [];

  if (!section) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 20 }}>
        <Text style={{ color: th.text }}>القسم غير موجود.</Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={{ fontSize: 40 }}>{section.emoji}</Text>
      <Text style={{ color: th.text, fontSize: 26, fontWeight: '900' }}>{section.nameAr}</Text>
      <Text style={{ color: th.textDim }}>{section.nameEn} — {section.focusAr}</Text>

      <Card th={th} style={{ borderColor: th.danger }}>
        <Text style={{ color: th.danger, fontWeight: '800' }}>⚠️ تنبيهات السلامة</Text>
        <Text style={{ color: th.text, marginTop: 4, lineHeight: 22 }}>{lessons[0]?.safetyAr}</Text>
        <Text style={{ color: th.textDim, marginTop: 8, fontSize: 12, lineHeight: 18 }}>
          هذا المحتوى تعليمي للتدريب الرياضي المتفق عليه فقط، ولا يشجع على الاعتداء أو استخدام الحركات خارج نطاق التدريب الآمن والقانوني.
        </Text>
      </Card>

      <SectionTitle text="المنهج — من المبتدئ إلى المتقدم" th={th} />
      {lessons.map((l) => (
        <Card key={l.id} th={th}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: th.text, fontWeight: '800', fontSize: 17 }}>
              {l.order}. {l.nameAr}
            </Text>
            <Text style={{ color: th.primary, fontWeight: '700', fontSize: 12 }}>{LEVEL_AR[l.level]}</Text>
          </View>
          <Text style={{ color: th.textDim, marginTop: 2 }}>{l.nameEn} · {l.durationMin} دقيقة</Text>
          <Text style={{ color: th.text, marginTop: 8, lineHeight: 22 }}>{l.summaryAr}</Text>
          {l.drillsAr.map((d, i) => (
            <Text key={i} style={{ color: th.textDim, marginTop: 4, lineHeight: 20 }}>• {d}</Text>
          ))}
        </Card>
      ))}

      <PrimaryButton
        th={th}
        label="ابدأ جلسة تدريب هذا القسم"
        onPress={() => router.push({ pathname: '/session', params: { exercise: 'shadowbox', note: section.nameAr } })}
      />
      <Text style={{ color: th.textDim, fontSize: 12, textAlign: 'center', marginTop: 8 }}>
        جلسات هذا القسم تُجدول تلقائياً في خطتك عند اختيار الرياضة في الاستبيان.
      </Text>
    </ScrollView>
  );
}
