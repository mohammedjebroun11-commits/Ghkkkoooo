import React, { useState } from 'react';
import { ActivityIndicator, Modal, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { lookupOffBarcode, OffProduct } from '@/lib/external';
import { useUi } from '@/ui-context';
import { Card, PrimaryButton } from '@/components/ui';

export default function BarcodeScanner({ visible, onClose, onProduct }: {
  visible: boolean; onClose: () => void; onProduct: (p: Omit<OffProduct, 'code'> & { code?: string }) => void;
}) {
  const { th } = useUi();
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [permission, requestPermission] = useCameraPermissions();

  const resolve = async (code: string) => {
    setBusy(true);
    setErr('');
    try {
      const p = await lookupOffBarcode(code.trim());
      if (!p) { setErr('لم يُعثر على المنتج في Open Food Facts.'); return; }
      onProduct({ name: p.name, per100g: p.per100g });
      onClose();
    } catch {
      setErr('تعذر الاتصال بـ Open Food Facts.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: th.bg, padding: 16, paddingTop: 60 }}>
        <Text style={{ color: th.text, fontSize: 22, fontWeight: '900' }}>ماسح الباركود</Text>
        <Text style={{ color: th.textDim, marginVertical: 6 }}>
          البحث عبر Open Food Facts (ODbL) — لا تُرسل بياناتك الشخصية.
        </Text>

        {Platform.OS !== 'web' && (
          <View style={{ height: 320, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000', marginBottom: 12 }}>
            {permission?.granted ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
                onBarcodeScanned={busy ? undefined : ({ data }) => resolve(data)}
              />
            ) : (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Text style={{ color: '#fff', textAlign: 'center', padding: 20 }}>
                  يحتاج ماسح الباركود صلاحية الكاميرا.
                </Text>
                <PrimaryButton th={th} small label="منح الصلاحية" onPress={() => requestPermission()} />
              </View>
            )}
          </View>
        )}

        {Platform.OS === 'web' && (
          <Text style={{ color: th.textDim, marginBottom: 8 }}>
            الماسح بالكاميرا يعمل في تطبيق الهاتف — على الويب أدخل الرمز يدوياً.
          </Text>
        )}

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            style={[{ flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: th.text, backgroundColor: th.card, borderColor: th.border }]}
            placeholder="أو أدخل الباركود يدوياً" placeholderTextColor={th.textDim}
            keyboardType="numeric" value={manual} onChangeText={setManual}
          />
          <PrimaryButton th={th} small label={busy ? '' : 'بحث'} onPress={() => resolve(manual)} />
        </View>
        {busy && <ActivityIndicator color={th.primary} style={{ marginTop: 10 }} />}
        {!!err && <Text style={{ color: th.danger, marginTop: 8 }}>{err}</Text>}
        <PrimaryButton th={th} small label="إغلاق" onPress={onClose} />
      </View>
    </Modal>
  );
}
