import { useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../api';
import { colors, Button, ErrorText } from '../ui';

export default function AlertsScreen() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/notifications');
      setItems(data.notifications);
      setUnread(data.unread);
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

  const open = async (n) => {
    if (n.read) return;
    try {
      await api.patch(`/notifications/${n._id}/read`);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const readAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingTop: 60 }}
      data={items}
      keyExtractor={(n) => n._id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        <View>
          <Text style={styles.title}>Alerts{unread > 0 ? ` (${unread} new)` : ''}</Text>
          {unread > 0 && <Button title="Mark all as read" onPress={readAll} secondary />}
          <ErrorText>{error}</ErrorText>
        </View>
      }
      ListEmptyComponent={!error ? <Text style={styles.empty}>No alerts yet.</Text> : null}
      renderItem={({ item }) => (
        <TouchableOpacity onPress={() => open(item)} style={[styles.card, !item.read && styles.unread]}>
          <Text style={[styles.cardTitle, !item.read && { color: colors.primary }]}>
            {!item.read ? '● ' : ''}
            {item.title}
          </Text>
          <Text style={styles.body}>{item.body}</Text>
          <Text style={styles.small}>{new Date(item.createdAt).toLocaleString()}</Text>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: colors.primary, marginBottom: 12 },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, marginBottom: 10 },
  unread: { backgroundColor: '#f3f8f5', borderColor: colors.primary },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  body: { marginTop: 4, color: colors.text },
  small: { color: colors.muted, fontSize: 12, marginTop: 6 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 30 },
});