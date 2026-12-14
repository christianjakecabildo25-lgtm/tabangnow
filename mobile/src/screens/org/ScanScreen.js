import { useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import api, { errorMessage } from '../../api';
import { colors, Input, Button } from '../../ui';

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [result, setResult] = useState(null); // { ok, text }
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false); // the camera reports the same code many times

  const confirm = async (payload) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const { data } = await api.post('/pledges/receive', { payload: payload.trim() });
      setResult({
        ok: true,
        text: `Received ${data.pledge.quantity} ${data.pledge.unit || data.need?.unit || ''} of ${data.pledge.itemName || data.need?.itemName || 'items'}.`,
      });
    } catch (err) {
      setResult({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    lock.current = false;
    setResult(null);
    setManual('');
  };

  return (
    <ScrollView contentContainerStyle={styles.box} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Confirm receipt</Text>

      {result ? (
        <View style={[styles.result, result.ok ? styles.ok : styles.bad]}>
          <Text style={[styles.resultTitle, { color: result.ok ? '#176b32' : '#b03a2e' }]}>
            {result.ok ? 'Receipt confirmed' : 'Could not confirm'}
          </Text>
          <Text style={styles.resultText}>{result.text}</Text>
          <View style={{ marginTop: 14 }}>
            <Button title="Scan another" icon="qr-code" onPress={reset} />
          </View>
        </View>
      ) : (
        <View>
          {permission?.granted ? (
            <View style={styles.cameraBox}>
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => confirm(data)}
              />
              <Text style={styles.hint}>Point the camera at the donor's QR code.</Text>
            </View>
          ) : (
            <View>
              <Text style={styles.hint}>Camera access is needed to scan the donor's QR code.</Text>
              <Button title="Allow camera" onPress={requestPermission} />
            </View>
          )}

          <Text style={styles.section}>No camera? Paste the code</Text>
          <Input label="QR code text" value={manual} onChangeText={setManual} placeholder="tabangnow:pledge:..." />
          <Button title="Confirm with this code" icon="qr-code" onPress={() => confirm(manual)} loading={busy} secondary />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 20, paddingTop: 60, backgroundColor: colors.bg, flexGrow: 1 },
  title: { fontSize: 26, fontWeight: '800', color: colors.primary, marginBottom: 14 },
  cameraBox: { marginBottom: 10 },
  camera: { height: 300, borderRadius: 12, overflow: 'hidden' },
  hint: { color: colors.muted, marginVertical: 10 },
  section: { fontSize: 16, fontWeight: '700', marginTop: 24, marginBottom: 10, color: colors.text },
  result: { borderRadius: 12, padding: 18, borderWidth: 1 },
  ok: { backgroundColor: '#eaf7ee', borderColor: '#9ad3ab' },
  bad: { backgroundColor: '#fdecea', borderColor: '#e6a49c' },
  resultTitle: { fontSize: 18, fontWeight: '800' },
  resultText: { marginTop: 14 > 0 ? 6 : 6, color: colors.text },
});