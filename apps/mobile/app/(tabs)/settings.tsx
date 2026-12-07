import React, { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { LANGS, Lang } from '@fitcombat/shared';
import { scheduleDailyReminder, cancelDailyReminder } from '@/lib/notifications';
import { useUi } from '@/ui-context';
import { useStore } from '@/store';
import { Card, Chip, PrimaryButton, SectionTitle } from '@/components/ui';

export default function SettingsPage() {
  const { th } = useUi();
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const healthConsent = useStore((s) => s.healthConsent);
  const wipeHealthData = useStore((s) => s.wipeHealthData);
  const [legalOpen, setLegalOpen] = useState<'terms' | 'privacy' | null>(null);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <SectionTitle text="اللغة والمظهر" th={th} />
      <Card th={th}>
        <View style={styles.chips}>
          {LANGS.map((l) => (
            <Chip key={l.code} th={th} label={`${l.flag} ${l.label}`} active={settings.lang === l.code}
              onPress={() => updateSettings({ lang: l.code as Lang })} />
          ))}
        </View>
        <View style={styles.consentRow}>
          <Text style={{ color: th.text, flex: 1 }}>🌙 الوضع الليلي</Text>
          <Switch value={settings.dark} onValueChange={(v) => updateSettings({ dark: v })} trackColor={{ true: th.primary }} />
        </View>
      </Card>

      <SectionTitle text="التنبيهات" th={th} />
      <Card th={th}>
        <View style={styles.consentRow}>
          <Text style={{ color: th.text, flex: 1, lineHeight: 22 }}>
            تذكير يومي بالتمرين (بعد موافقتك) — يُرسل فقط ضمن الساعات المسموحة ولا شيء أثناء النوم.
          </Text>
          <Switch value={settings.reminderEnabled} onValueChange={async (v) => {
            updateSettings({ reminderEnabled: v });
            if (v) {
              const res = await scheduleDailyReminder({
                hour: settings.reminderHour, quietFrom: settings.quietFrom, quietTo: settings.quietTo, lang: settings.lang,
              });
              if (!res.ok) {
                updateSettings({ reminderEnabled: false });
                Alert.alert('التنبيهات', res.reason ?? 'تعذر الجدولة.');
              }
            } else {
              await cancelDailyReminder();
            }
          }} trackColor={{ true: th.primary }} />
        </View>
        {settings.reminderEnabled && (
          <>
            <View style={styles.chips}>
              {[6, 8, 12, 17, 18, 19, 20, 21].map((h) => (
                <Chip key={h} th={th} label={`${h}:00`} active={settings.reminderHour === h} onPress={async () => {
                  updateSettings({ reminderHour: h });
                  await scheduleDailyReminder({ hour: h, quietFrom: settings.quietFrom, quietTo: settings.quietTo, lang: settings.lang });
                }} />
              ))}
            </View>
            <Text style={{ color: th.textDim, fontSize: 12, lineHeight: 18 }}>
              فترة الهدوء (لا تنبيهات): من {settings.quietFrom}:00 حتى {settings.quietTo}:00 — قابلة للتخصيص في نسخة قادمة مع إشعارات النظام عبر expo-notifications.
            </Text>
          </>
        )}
      </Card>

      <SectionTitle text="🔒 الخصوصية والبيانات الصحية" th={th} />
      <Card th={th}>
        <View style={styles.consentRow}>
          <Text style={{ color: th.text, flex: 1, lineHeight: 22 }}>
            حفظ بياناتي الصحية على هذا الجهاز (الوزن، القياسات، سجل التمارين)
          </Text>
          <Switch value={healthConsent} onValueChange={() => {}} trackColor={{ true: th.primary }} />
        </View>
        <Text style={{ color: th.textDim, fontSize: 12, lineHeight: 18 }}>
          {healthConsent
            ? '✅ بياناتك الصحية محفوظة على جهازك فقط. لا تُشارك ولا تُستخدم للإعلانات إطلاقاً.'
            : 'لا تُحفظ بيانات صحية بدون موافقة صريحة.'}
        </Text>
        <PrimaryButton th={th} small danger label="حذف بياناتي الصحية الآن" onPress={() =>
          Alert.alert('تأكيد الحذف', 'سيتم حذف الوزن، القياسات، سجل التمارين والوجبات من هذا الجهاز نهائياً. هل أنت متأكد؟', [
            { text: 'إلغاء', style: 'cancel' },
            { text: 'حذف نهائي', style: 'destructive', onPress: wipeHealthData },
          ])
        } />
      </Card>

      <SectionTitle text="الاشتراك" th={th} />
      <Card th={th}>
        <Text style={{ color: th.text, fontWeight: '800' }}>الخطة المجانية</Text>
        <Text style={{ color: th.textDim, lineHeight: 20 }}>كل ميزات التدريب الأساسية، مع إعلانات عامة قليلة وغير مزعجة — لا إعلانات أبداً أثناء التمرين.</Text>
        <Text style={{ color: th.text, fontWeight: '800', marginTop: 10 }}>Premium — تجربة مجانية 7 أيام</Text>
        <Text style={{ color: th.textDim, lineHeight: 20 }}>
          بدون إعلانات + ميزات متقدمة (تحليل الحركة بالكاميرا التجريبي، تقارير أسبوعية موسعة).
          قبل الدفع ستظهر شاشة توضح: السعر، موعد التجديد التلقائي، وطريقة الإلغاء في أي وقت من متجر التطبيقات.
        </Text>
        <PrimaryButton th={th} small label={settings.premium ? 'Premium مفعّل ✓' : 'تجربة 7 أيام (واجهة توضيحية — لن يُطلب دفع فعلي)'} onPress={() =>
          Alert.alert('تجربة تجريبية', 'هذه نسخة توضيحية: الدفع الفعلي يُفعَّل عبر متجر Google Play/Apple عند النشر. لن يُطلب منك دفع الآن.', [
            { text: 'حسناً' },
          ])
        } />
      </Card>

      <SectionTitle text="الشروط والقوانين" th={th} />
      <Card th={th}>
        <Text style={{ color: th.text, lineHeight: 22 }}>⚠️ هذا التطبيق لا يستبدل الطبيب.</Text>
        <Text style={{ color: th.textDim, fontSize: 12, marginTop: 4, lineHeight: 18 }}>
          لا يقدم تشخيصاً طبياً ولا وعوداً بعلاج. تحليل الحركة بالكاميرا (عند توفره) أداة تعليمية تجريبية وليس قياساً احترافياً. استشر مختصاً قبل أي برنامج تدريبي أو غذائي، خاصة مع وجود إصابات أو أدوية.
        </Text>
        <View style={styles.row}>
          <PrimaryButton th={th} small label="شروط الاستخدام" onPress={() => setLegalOpen('terms')} />
          <PrimaryButton th={th} small label="سياسة الخصوصية" onPress={() => setLegalOpen('privacy')} />
        </View>
      </Card>

      <SectionTitle text="حول المشروع" th={th} />
      <Card th={th}>
        <Text style={{ color: th.textDim, fontSize: 12, lineHeight: 20 }}>
          FitCombat AI v0.1.0 — مبني على أساس مفتوح المصدر: بنية مستوحاة من Lyftr وHealthOS (MIT)، وبيانات اختيارية من wger API (CC-BY-SA) وOpen Food Facts (ODbL). أفكار تحليل الحركة معاد تنفيذها أصلاً بترخيصنا فوق MediaPipe (Apache-2.0). التفاصيل في THIRD_PARTY_NOTICES.
        </Text>
        <Text style={{ color: th.primary, marginTop: 6, fontWeight: '700' }} onPress={() => Linking.openURL('https://github.com/')}>
          المصدر على GitHub
        </Text>
      </Card>

      {legalOpen && (
        <Card th={th} style={{ borderColor: th.primary }}>
          <Text style={{ color: th.text, fontWeight: '900' }}>{legalOpen === 'terms' ? 'شروط الاستخدام' : 'سياسة الخصوصية'}</Text>
          <Text style={{ color: th.textDim, fontSize: 12, lineHeight: 20, marginTop: 6 }}>
            {legalOpen === 'terms'
              ? 'الاستخدام الشخصي فقط. المحتوى التعليمي للتدريب الرياضي المتفق عليه؛ يُمنع استخدام أي حركة للإيذاء. تحمل مسؤولية اللياقة الصحية للبدء. قد تتغير الميزات مع التحديثات.'
              : 'نجمع الحد الأدنى: ملفك التدريبي وبياناتك الصحية إن وافقت، وتُخزن محلياً على جهازك أو على خادمك الذاتي. لا نبيع البيانات ولا نستخدم البيانات الصحية للإعلانات. يمكنك تعديل أو حذف كل بياناتك من هذه الشاشة. بيانات الأطعمة تُجلب من Open Food Facts دون إرسال هويتك.'}
          </Text>
          <PrimaryButton th={th} small label="إغلاق" onPress={() => setLegalOpen(null)} />
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
});
