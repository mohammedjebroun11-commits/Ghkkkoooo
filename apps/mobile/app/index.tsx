import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LANGS, Lang } from '@fitcombat/shared';
import { useUi } from '@/ui-context';
import { useStore } from '@/store';
import { PrimaryButton } from '@/components/ui';

export default function Welcome() {
  const router = useRouter();
  const { th } = useUi();
  const lang = useStore((s) => s.settings.lang);
  const updateSettings = useStore((s) => s.updateSettings);
  const onboarded = useStore((s) => s.onboarded);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={styles.wrap}>
      <View style={styles.logo}>
        <Text style={{ fontSize: 72 }}>🥊</Text>
        <Text style={[styles.title, { color: th.text }]}>FitCombat AI</Text>
        <Text style={[styles.tagline, { color: th.textDim }]}>
          {LANGS.find((l) => l.code === lang)?.label} · لياقة · قتال · تغذية
        </Text>
      </View>

      <Text style={[styles.langLabel, { color: th.textDim }]}>اختر لغتك / Choose your language / Choisissez votre langue</Text>
      <View style={styles.langRow}>
        {LANGS.map((l) => (
          <Pressable
            key={l.code}
            onPress={() => updateSettings({ lang: l.code as Lang })}
            style={[styles.langBtn, { backgroundColor: lang === l.code ? th.primary : th.card, borderColor: th.border }]}
          >
            <Text style={{ fontSize: 26 }}>{l.flag}</Text>
            <Text style={{ color: lang === l.code ? '#fff' : th.text, fontWeight: '700', marginTop: 4 }}>{l.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ color: th.textDim, textAlign: 'center', lineHeight: 20, marginTop: 12 }}>
        هذا التطبيق لا يستبدل الطبيب. استشر مختصاً قبل بدء أي برنامج تدريبي أو غذائي.{'\n'}
        This app does not replace a doctor.
      </Text>

      <PrimaryButton
        th={th}
        label={lang === 'ar' ? 'ابدأ' : lang === 'fr' ? 'Commencer' : 'Get started'}
        onPress={() => router.replace(onboarded ? '/(tabs)/dashboard' : '/onboarding')}
      />
      {onboarded && (
        <PrimaryButton th={th} small label={lang === 'ar' ? 'الذهاب للرئيسية' : 'Go to home'} onPress={() => router.replace('/(tabs)/dashboard')} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: { alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 40, fontWeight: '900', marginTop: 8 },
  tagline: { marginTop: 6, textAlign: 'center' },
  langLabel: { textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  langRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10 },
  langBtn: { alignItems: 'center', padding: 14, borderRadius: 18, borderWidth: 1, minWidth: 96 },
});
