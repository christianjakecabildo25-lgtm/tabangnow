import { useEffect, useState, useCallback } from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import api, { errorMessage } from '../../api';
import { colors, Button, ErrorText } from '../../ui';
import { StatusBadge, formatDate } from '../../components';

export default function PledgeDetailScreen({ route }) {
  const { id } = route.params;
  const [pledge, setPledge] = useState(null);
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/pledges/${id}`);
      setPledge(data.pledge);
      if (['collected', 'delivered'].includes(data.pledge.status)) {
        const qr = await api.get(`/pledges/${id}/qr`);
        setPayload(qr.data.payload);
      } else {
        setPayload(null);
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const move = async (status) => {
    setError('');
    setBusy(true);
    try {
      await api.patch(`/pledges/${id}/status`, { status });
      setConfirmCancel(false);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!pledge) {
    return (
      <View style={styles.box}>
        <ErrorText>{error}</ErrorText>
        {!error && <Text>Loading...</Text>}
      </View>
    );
  }

  const s = pledge.status;
  const itemName = pledge.itemName || pledge.need?.itemName;
  const unit = pledge.unit || pledge.need?.unit;
  const dropOff = pledge.need?.dropOffAddress || pledge.organization?.address || 'Ask the organization';

  return (
    <ScrollView contentContainerStyle={styles.box}>
      <StatusBadge status={s} />
      <Text style={styles.title}>
        {pledge.quantity} {unit} of {itemName}
      </Text>
      <Text style={styles.line}>For: {pledge.organization?.name}</Text>
      <Text style={styles.line}>Drop-off: {dropOff}</Text>
      <Text style={styles.line}>{pledge.need ? 'Pledged' : 'Offered'} on {formatDate(pledge.createdAt)}</Text>
      {!pledge.need && <Text style={styles.line}>Free donation (not tied to a listed need)</Text>}
      {pledge.note ? <Text style={styles.line}>Note: {pledge.note}</Text> : null}

      <ErrorText>{error}</ErrorText>

      {s === 'offered' && (
        <Text style={styles.help}>
          Waiting for {pledge.organization?.name} to accept your offer. Please do not bring the items yet.
        </Text>
      )}
      {s === 'declined' && (
        <Text style={styles.declined}>Declined by the organization: {pledge.declineReason || 'no reason given'}</Text>
      )}
      {s === 'pledged' && <Text style={styles.help}>Gather the items, then mark them as collected.</Text>}
      {s === 'collected' && <Text style={styles.help}>When you hand the items over, mark them as delivered.</Text>}
      {s === 'delivered' && (
        <Text style={styles.help}>Show this QR code to the organization so they can confirm they received it.</Text>
      )}
      {s === 'received' && (
        <Text style={styles.done}>Received by the organization on {formatDate(pledge.receivedAt)}. Thank you!</Text>
      )}
      {s === 'cancelled' && <Text style={styles.help}>This pledge was cancelled.</Text>}

      {payload && (
        <View style={styles.qr}>
          <QRCode value={payload} size={220} />
        </View>
      )}

      {s === 'pledged' && <Button title="Mark as collected" icon="cube" onPress={() => move('collected')} loading={busy} />}
      {s === 'collected' && <Button title="Mark as delivered" icon="car" onPress={() => move('delivered')} loading={busy} />}
      {(s === 'offered' || s === 'pledged' || s === 'collected') && (
        <Button
          title={confirmCancel ? 'Tap again to cancel' : s === 'offered' ? 'Withdraw offer' : 'Cancel pledge'}
          icon="close-circle"
          onPress={() => (confirmCancel ? move('cancelled') : setConfirmCancel(true))}
          secondary
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 20, backgroundColor: colors.bg, flexGrow: 1 },
  title: { fontSize: 24, fontWeight: '800', marginTop: 10, marginBottom: 8, color: colors.text },
  line: { fontSize: 15, marginTop: 4, color: colors.text },
  help: { marginTop: 16, color: colors.muted },
  declined: { marginTop: 16, color: '#b03a2e', fontWeight: '700' },
  done: { marginTop: 16, color: '#176b32', fontWeight: '700' },
  qr: { alignItems: 'center', marginVertical: 20, padding: 16, backgroundColor: '#fff' },
});