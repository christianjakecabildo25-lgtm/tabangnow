import { useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../../api';
import { colors, Button, Input, ErrorText } from '../../ui';
import { StatusBadge, formatDate } from '../../components';

function PledgeCard({ item, onChanged }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const itemName = item.itemName || item.need?.itemName;
  const unit = item.unit || item.need?.unit;

  const respond = async (action) => {
    setError('');
    if (action === 'decline' && reason.trim().length < 3) {
      return setError('Give a reason of at least 3 characters');
    }
    setBusy(true);
    try {
      await api.patch(`/pledges/${item._id}/respond`, { action, reason: reason.trim() || undefined });
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, item.status === 'delivered' && styles.ready, item.status === 'offered' && styles.offer]}>
      <View style={styles.row}>
        <Text style={styles.cardTitle}>
          {item.quantity} {unit} of {itemName}
        </Text>
        <StatusBadge status={item.status} />
      </View>
      <Text style={styles.line}>From {item.donor?.name}</Text>
      {!item.need && <Text style={styles.small}>Free donation (not on your list of needs)</Text>}
      {item.note ? <Text style={styles.small}>Note: {item.note}</Text> : null}
      <Text style={styles.small}>{item.status === 'offered' ? 'Offered' : 'Pledged'} {formatDate(item.createdAt)}</Text>
      {item.status === 'declined' && item.declineReason ? (
        <Text style={styles.declined}>You declined: {item.declineReason}</Text>
      ) : null}
      {item.status === 'delivered' && (
        <Text style={styles.hint}>Ready: scan the donor's QR code to confirm receipt.</Text>
      )}

      <ErrorText>{error}</ErrorText>

      {item.status === 'offered' && !declining && (
        <View style={{ marginTop: 10 }}>
          <Button title="Accept offer" icon="checkmark-circle" onPress={() => respond('accept')} loading={busy} />
          <Button title="Decline..." icon="close-circle" onPress={() => setDeclining(true)} secondary />
        </View>
      )}
      {item.status === 'offered' && declining && (
        <View style={{ marginTop: 10 }}>
          <Input label="Reason for declining" value={reason} onChangeText={setReason} autoCapitalize="sentences" />
          <Button title="Confirm decline" onPress={() => respond('decline')} loading={busy} />
          <Button title="Back" onPress={() => { setDeclining(false); setError(''); }} secondary />
        </View>
      )}
    </View>
  );
}

export default function IncomingScreen() {
  const [pledges, setPledges] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/pledges/incoming');
      setPledges(data.pledges);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingTop: 60 }}
      data={pledges}
      keyExtractor={(p) => p._id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        <View>
          <Text style={styles.title}>Incoming pledges</Text>
          <ErrorText>{error}</ErrorText>
        </View>
      }
      ListEmptyComponent={!error ? <Text style={styles.empty}>No pledges yet.</Text> : null}
      renderItem={({ item }) => <PledgeCard item={item} onChanged={load} />}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: colors.primary, marginBottom: 12 },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, marginBottom: 12 },
  ready: { borderColor: '#6a2ca3', backgroundColor: '#faf5fe' },
  offer: { borderColor: '#1f4fa3', backgroundColor: '#f2f6ff' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 16, fontWeight: '700', flex: 1, marginRight: 8, color: colors.text },
  line: { marginTop: 4, color: colors.text },
  small: { color: colors.muted, fontSize: 13, marginTop: 2 },
  declined: { color: '#b03a2e', marginTop: 6 },
  hint: { color: '#6a2ca3', fontWeight: '600', marginTop: 8 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 30 },
});