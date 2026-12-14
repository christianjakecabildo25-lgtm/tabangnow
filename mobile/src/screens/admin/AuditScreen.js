import { useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../../api';
import { colors, Button, ErrorText } from '../../ui';

const TYPES = [
  ['', 'All'],
  ['user', 'User'],
  ['organization', 'Organization'],
  ['need', 'Need'],
  ['pledge', 'Pledge'],
];

export default function AuditScreen() {
  const [type, setType] = useState('');
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/audit', { params: { entityType: type || undefined, page: 1, limit: 30 } });
      setLogs(data.logs);
      setTotal(data.total);
      setPage(1);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [type]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const more = async () => {
    setBusy(true);
    try {
      const next = page + 1;
      const { data } = await api.get('/audit', { params: { entityType: type || undefined, page: next, limit: 30 } });
      setLogs((old) => [...old, ...data.logs]);
      setPage(next);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingTop: 60 }}
      data={logs}
      keyExtractor={(l) => l._id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        <View>
          <Text style={styles.title}>Audit trail</Text>
          <Text style={styles.sub}>Permanent record. Entries cannot be edited or deleted. {total} total.</Text>
          <View style={styles.chips}>
            {TYPES.map(([value, label]) => (
              <TouchableOpacity
                key={label}
                onPress={() => setType(value)}
                style={[styles.chip, type === value && styles.chipActive]}
              >
                <Text style={[styles.chipText, type === value && { color: '#fff' }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <ErrorText>{error}</ErrorText>
        </View>
      }
      ListEmptyComponent={!error ? <Text style={styles.empty}>No entries.</Text> : null}
      ListFooterComponent={
        logs.length < total ? <Button title="Load more" onPress={more} loading={busy} secondary /> : null
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.action}>{item.action}</Text>
          {item.fromStatus || item.toStatus ? (
            <Text style={styles.line}>
              {item.fromStatus || 'none'} → {item.toStatus || 'none'}
            </Text>
          ) : null}
          <Text style={styles.small}>
            By {item.actor?.name || 'system'} ({item.actorRole}) · {new Date(item.timestamp).toLocaleString()}
          </Text>
          <Text style={styles.id}>
            {item.entityType} {item.entityId}
          </Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: colors.primary },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  chip: {
    borderWidth: 1, borderColor: colors.primary, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, marginBottom: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600' },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, marginBottom: 10 },
  action: { fontWeight: '800', color: colors.text },
  line: { marginTop: 2, color: colors.text },
  small: { color: colors.muted, fontSize: 13, marginTop: 4 },
  id: { color: '#999', fontSize: 11, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 30 },
});