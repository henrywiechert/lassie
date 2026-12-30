import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isBarcode } from '../domain/products.ts';
import type { Texts } from '../i18n/index.ts';
import { styles as field } from './FieldInput.tsx';
import { colors } from './colors.ts';
import { Button } from './parts.tsx';
import { Text, TextInput } from './text.tsx';

type Props = { t: Texts; onCode: (barcode: string) => void; onClose: () => void };

export function Scanner({ t, onCode, onClose }: Props) {
  const [permission, request] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [typed, setTyped] = useState('');
  const done = useRef(false); // die Kamera meldet denselben Code mehrfach
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void request();
  }, [permission, request]);

  const accept = (code: string) => {
    if (done.current || !isBarcode(code)) return;
    done.current = true;
    onCode(code);
  };
  const complete = typed.length >= 8;

  return (
    <Modal animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        {permission?.granted ? (
          <CameraView
            style={styles.camera} facing="back" enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a'] }} onBarcodeScanned={({ data }) => accept(data)}
          />
        ) : (
          <View style={[styles.camera, styles.denied]}><Text style={styles.deniedText}>{permission ? t.scanDenied : ''}</Text></View>
        )}
        <View style={[styles.panel, { paddingBottom: insets.bottom + 12 }]}>
          <Text style={field.help}>{t.scanHint}</Text>
          <View style={field.row}>
            <TextInput
              style={[field.text, field.grow]} keyboardType="number-pad" accessibilityLabel={t.barcode} placeholder={t.barcode}
              placeholderTextColor={colors.muted} maxLength={14} value={typed} onChangeText={(v) => setTyped(v.replace(/\D/g, ''))}
            />
            <Button kind="primary" label={t.add} disabled={!isBarcode(typed)} onPress={() => accept(typed)} />
          </View>
          {complete && !isBarcode(typed) ? <Text style={field.help}>{t.barcodeInvalid}</Text> : null}
          <View style={styles.actions}>
            <Button label={t.cancel} onPress={onClose} />
            {permission?.granted ? <Button label={t.light} onPress={() => setTorch((on) => !on)} /> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  denied: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  deniedText: { color: '#FFF', fontSize: 17, textAlign: 'center' },
  panel: { padding: 16, gap: 12, backgroundColor: colors.background },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
});
