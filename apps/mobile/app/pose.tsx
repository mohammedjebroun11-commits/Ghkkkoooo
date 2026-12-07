import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useUi } from '@/ui-context';
import { PoseCamera } from '@/pose/PoseCamera';
import { PoseMode } from '@/pose/useRepCoach';
import { Card, Chip, SectionTitle } from '@/components/ui';
import { useState } from 'react';

const MODES: { id: PoseMode; ar: string }[] = [
  { id: 'squat', ar: 'سكوات' },
  { id: 'pushup', ar: 'ضغط' },
  { id: 'curl', ar: 'مرجحة ذراع' },
  { id: 'punch', ar: 'لكمات (سرعة)' },
];

export default function PoseScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { th } = useUi();
  const [selected, setSelected] = useState<PoseMode>((mode as PoseMode) || 'squat');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <SectionTitle text="تحليل الحركة بالكاميرا — تجريبي" th={th} />
      <Card th={th} style={{ borderColor: th.danger }}>
        <Text style={{ color: th.text, lineHeight: 22 }}>
          المعالجة تتم على جهازك فقط ولا تُرسل أي صورة أو فيديو إلى أي خادم. هذه أداة تدريبية تعليمية وليست قياساً احترافياً أو طبياً، وتقديرات تقنيات الملاكمة استرشادية فقط.
        </Text>
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginVertical: 10 }}>
        {MODES.map((m) => (
          <Chip key={m.id} th={th} label={m.ar} active={selected === m.id} onPress={() => setSelected(m.id)} />
        ))}
      </View>
      <PoseCamera key={selected} mode={selected} />
      <Text style={{ color: th.textDim, fontSize: 12, marginTop: 10, lineHeight: 18 }}>
        على الويب يعمل التحليل عبر MediaPipe Tasks Vision (Apache-2.0) مع تحميل النموذج من CDN في أول تشغيل. على أندرويد تحتاج الصلاحية أعلاه، ومعالجة الإطارات الكاملة موثقة في docs/ARCHITECTURE.md.
      </Text>
    </ScrollView>
  );
}
