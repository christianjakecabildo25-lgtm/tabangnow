import { useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../../api';
import { colors, Button, Input, ErrorText } from '../../ui';
import { StatusBadge, formatDate } from '../../components';

const FILTERS = [
  ['pending', 'Pending'],
  ['verified', 'Verified'],
  ['rejected', 'Rejected'],
];

function OrgCard({ org, onChanged }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const act = async (path, body) => {
    setError('');
    setBusy(true);
    try {
      await api.patch(`/organizations/${org._id}/${path}`, body);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reject = () => {
    if (reason.trim().length < 3) return setError('Give a reason of at least 3 characters');
    act('reject', { reason: reason.trim() });
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.cardTitle}>{org.name}</Text>
        <StatusBadge status={org.status} />
      </View>
      <Text style={styles.line}>Type: {String(org.type || 'other').replace('_', ' ')}</Text>
      <Text style={styles.line}>Address: {org.address}</Text>
      {org.contactNumber ? <Text style={styles.line}>Contact: {org.contactNumber}</Text> : null}
      <Text style={styles.line}>
        Representative: {org.representative?.name} ({org.representative?.email})
      </Text>
      <Text style={styles.small}>Submitted {formatDate(org.createdAt)}</Text>
      {org.status === 'rejected' && org.rejectionReason ? (
        <Text style={styles.reason}>Reason: {org.rejectionReason}</Text>
      ) : null}

      <ErrorText>{error}</ErrorText>

      {org.status === 'pending' && !rejecting && (
        <View style={{ marginTop: 10 }}>
          <Button title="Verify organization" onPress={() => act('verify')} loading={busy} />
          <Button title="Reject..." onPress={() => setRejecting(true)} secondary />
        </View>
      )}

      {org.status === 'pending' && rejecting && (
        <View style={{ marginTop: 10 }}>
          <Input label="Reason for rejecting" value={reason} onChangeText={setReason} autoCapitalize="sentences" />
          <Button title="Confirm rejection" onPress={reject} loading={busy} />
          <Button title="Back" onPress={() => { setRejecting(false); setError(''); }} secondary />
        </View>
      )}
    </View>
  );
}

export default function OrganizationsScreen() {
  const [status, setStatus] = useState('pending');
  const [orgs, setOrgs] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/organizations', { params: { status } });
      setOrgs(data.organizations);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [status]);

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
      data={orgs}
      keyExtractor={(o) => o._id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        <View>
          <Text style={styles.title}>Organizations</Text>
          <View style={styles.chips}>
            {FILTERS.map(([value, label]) => (
              <TouchableOpacity
                key={value}
                onPress={() => setStatus(value)}
                style={[styles.chip, status === value && styles.chipActive]}
              >
                <Text style={[styles.chipText, status === value && { color: '#fff' }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <ErrorText>{error}</ErrorText>
        </View>
      }
      ListEmptyComponent={!error ? <Text style={styles.empty}>No {status} organizations.</Text> : null}
      renderItem={({ item }) => <OrgCard org={item} onChanged={load} />}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: colors.primary, marginBottom: 12 },
  chips: { flexDirection: 'row', marginBottom: 12 },
  chip: {
    borderWidth: 1, borderColor: colors.primary, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 6, marginRight: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600' },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 17, fontWeight: '700', flex: 1, marginRight: 8, color: colors.text },
  line: { marginTop: 4, color: colors.text },
  small: { color: colors.muted, fontSize: 13, marginTop: 4 },
  reason: { color: '#b03a2e', marginTop: 6 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 30 },
});