import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { scaleMacros, targets } from '@fitcombat/shared';
import BarcodeScanner from '@/components/BarcodeScanner';
import * as ImagePicker from 'expo-image-picker';
import { analyzeMealPhoto, hasServer, setAuthToken } from '@/lib/api';
import { useUi } from '@/ui-context';
import { todayStr, useStore } from '@/store';
import { Card, PrimaryButton, ProgressBar, SectionTitle } from '@/components/ui';

interface OffProduct {
  product_name?: string;
  product_name_ar?: string;
  nutriments?: Record<string, number | undefined>;
}

export default function Nutrition() {
  const { th } = useUi();
  const profile = useStore((s) => s.profile);
  const meals = useStore((s) => s.meals);
  const addMeal = useStore((s) => s.addMeal);
  const removeMeal = useStore((s) => s.removeMeal);
  const [q, setQ] = useState('');
  const [grams, setGrams] = useState('100');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [manualName, setManualName] = useState('');
  const [scanOpen, setScanOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoResult, setPhotoResult] = useState<{ name: string; kcal: number; protein: number; carbs: number; fat: number; notice: string; confidence: string } | null>(null);

  const today = todayStr();
  const todays = meals.filter((m) => m.date === today);
  const sum = todays.reduce((a, m) => ({
    kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat,
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const tg = profile ? targets(profile, profile.daysPerWeek >= 5 ? 'high' : profile.daysPerWeek >= 3 ? 'moderate' : 'light') : null;

  const searchOff = async () => {
    setErr('');
    setLoading(true);
    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=5&fields=code,product_name,product_name_ar,nutriments`
      );
      const data = (await res.json()) as { products?: OffProduct[] };
      const p = data.products?.[0];
      const n = p?.nutriments;
      if (!n || n['energy-kcal_100g'] == null) {
        setErr('لا نتائج كافية — أدخل القيم يدوياً.');
        return;
      }
      addMeal({
        id: `m_${Date.now()}`, date: today,
        name: p?.product_name_ar || p?.product_name || q,
        grams: Number(grams) || 100,
        ...scaleMacros({ kcal: n['energy-kcal_100g'] ?? 0, protein: n['proteins_100g'] ?? 0, carbs: n['carbohydrates_100g'] ?? 0, fat: n['fat_100g'] ?? 0 }, Number(grams) || 100),
        source: 'off',
      });
      setQ('');
    } catch {
      setErr('تعذر الاتصال بـ Open Food Facts — أدخل وجبة يدوياً.');
    } finally {
      setLoading(false);
    }
  };

  const addManual = () => {
    if (!manualName.trim()) return;
    addMeal({ id: `m_${Date.now()}`, date: today, name: manualName.trim(), grams: Number(grams) || 100, kcal: 200, protein: 10, carbs: 20, fat: 6, source: 'manual' });
    setManualName('');
    setErr('أُضيفت قيم تقديرية عامة — عدّلها حسب الملصق الغذائي.');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: th.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <SectionTitle text="أهدافك اليومية (اختيارية — تقديرية)" th={th} />
      {tg ? (
        <Card th={th}>
          <View style={styles.goalRow}>
            <Text style={{ color: th.text, fontWeight: '800' }}>🔥 {sum.kcal} / {tg.kcal} كالوري</Text>
            <Text style={{ color: th.textDim }}>💧 {(sum.protein * 0 + tg.waterMl / 1000).toFixed(1)} لتر ماء يومياً</Text>
          </View>
          <ProgressBar value={sum.kcal / tg.kcal} th={th} color={th.primary} />
          <View style={styles.macroRow}>
            <Text style={{ color: th.textDim }}>بروتين {sum.protein}/{tg.protein}غ</Text>
            <Text style={{ color: th.textDim }}>كربو {sum.carbs}/{tg.carbs}غ</Text>
            <Text style={{ color: th.textDim }}>دهون {sum.fat}/{tg.fat}غ</Text>
          </View>
          <Text style={{ color: th.textDim, fontSize: 11, marginTop: 6 }}>
            تقديرات عامة (Mifflin-St Jeor) وليست نصيحة طبية أو غذائية مخصصة.
          </Text>
        </Card>
      ) : (
        <Card th={th}><Text style={{ color: th.textDim }}>أكمل الاستبيان لحساب أهداف تقديرية.</Text></Card>
      )}

      <SectionTitle text="إضافة طعام" th={th} />
      <Card th={th}>
        <TextInput style={[styles.input, { borderColor: th.border, color: th.text, backgroundColor: th.bg }]}
          placeholder="ابحث في Open Food Facts: شوفان، milk…" placeholderTextColor={th.textDim} value={q} onChangeText={setQ} />
        <View style={styles.row}>
          <TextInput style={[styles.input, { borderColor: th.border, color: th.text, backgroundColor: th.bg, flex: 1 }]}
            placeholder="الكمية بالغرام" placeholderTextColor={th.textDim} keyboardType="numeric" value={grams} onChangeText={setGrams} />
          <PrimaryButton th={th} small label={loading ? '...' : 'بحث وإضافة'} onPress={searchOff} />
        </View>
        <View style={styles.row}>
          <TextInput style={[styles.input, { borderColor: th.border, color: th.text, backgroundColor: th.bg, flex: 1 }]}
            placeholder="أو أدخل وجبة يدوياً" placeholderTextColor={th.textDim} value={manualName} onChangeText={setManualName} />
          <PrimaryButton th={th} small label="إضافة يدوية" onPress={addManual} />
        </View>
        <View style={styles.row}>
          <PrimaryButton th={th} small label="📷 ماسح الباركود" onPress={() => setScanOpen(true)} />
          <PrimaryButton th={th} small label={photoBusy ? '' : '🤖 تحليل صورة وجبة'} onPress={async () => {
            if (!hasServer()) {
              setErr('تحليل الصور يحتاج تشغيل الخادم مع GEMINI_API_KEY. يمكنك الإضافة يدوياً الآن.');
              return;
            }
            const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!perm.granted) { setErr('صلاحية المعرض مطلوبة لاختيار صورة الوجبة.'); return; }
            const img = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.4, base64: true });
            if (img.canceled || !img.assets[0]?.base64) return;
            setPhotoBusy(true); setErr(''); setPhotoResult(null);
            try {
              setAuthToken(useStore.getState().authToken);
              const r = await analyzeMealPhoto(img.assets[0].base64, 'image/jpeg', manualName || undefined);
              setPhotoResult(r);
            } catch (e) {
              setErr('فشل تحليل الصورة: ' + (e instanceof Error ? e.message.slice(0, 120) : String(e)));
            } finally { setPhotoBusy(false); }
          }} />
        </View>
        {photoResult && (
          <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: th.border }}>
            <Text style={{ color: th.text, fontWeight: '800' }}>{photoResult.name} — تقدير بصري ({photoResult.confidence})</Text>
            <Text style={{ color: th.textDim, fontSize: 12, marginVertical: 2 }}>
              {photoResult.kcal} كالوري · بروتين {photoResult.protein}غ · كربو {photoResult.carbs}غ · دهون {photoResult.fat}غ
            </Text>
            <Text style={{ color: th.textDim, fontSize: 11, lineHeight: 16 }}>{photoResult.notice}</Text>
            <PrimaryButton th={th} small label="إضافة للسجل بهذا التقدير" onPress={() => {
              addMeal({
                id: `m_${Date.now()}`, date: today, name: photoResult.name, grams: 0,
                kcal: Math.round(photoResult.kcal), protein: photoResult.protein, carbs: photoResult.carbs, fat: photoResult.fat,
                source: 'ai_photo',
              });
              setPhotoResult(null);
            }} />
          </View>
        )}
        {loading && <ActivityIndicator color={th.primary} />}
        {!!err && <Text style={{ color: th.textDim, marginTop: 6, fontSize: 12 }}>{err}</Text>}
        <Text style={{ color: th.textDim, fontSize: 11, marginTop: 8 }}>
          بيانات الأطعمة من Open Food Facts (قاعدة ODbL). ماسح الباركود يُضاف في تحديث قادم (OFF API مدعوم أصلاً).
        </Text>
      </Card>

      <SectionTitle text="سجل اليوم" th={th} />
      {todays.length === 0 && <Card th={th}><Text style={{ color: th.textDim }}>لا وجبات اليوم.</Text></Card>}
      {todays.map((m) => (
        <Pressable key={m.id} onLongPress={() => removeMeal(m.id)}>
          <Card th={th}>
            <View style={styles.rowBetween}>
              <Text style={{ color: th.text, fontWeight: '700', flex: 1 }}>{m.name} ({m.grams}غ)</Text>
              <Text style={{ color: th.textDim }}>{m.kcal} كالوري</Text>
            </View>
          </Card>
        </Pressable>
      ))}
      <Text style={{ color: th.textDim, fontSize: 11, textAlign: 'center' }}>اضغط مطولاً لحذف وجبة</Text>
      <BarcodeScanner
        visible={scanOpen}
        onClose={() => setScanOpen(false)}
        onProduct={(p) => {
          addMeal({
            id: `m_${Date.now()}`, date: today,
            name: p.name, grams: Number(grams) || 100,
            ...scaleMacros(p.per100g, Number(grams) || 100),
            source: 'off',
          });
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center' },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
});
