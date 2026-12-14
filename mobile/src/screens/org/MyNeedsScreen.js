import { useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../../api';
import { useAuth } from '../../AuthContext';
import { colors, Button, ErrorText } from '../../ui';
import { StatusBadge, formatDate } from '../../components';

export default function MyNeedsScreen({ navigation }) {
  const { organization, refresh } = useAuth();
  const [needs, setNeeds] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      await refresh(); // pick up a new verification status
      const { data } = await api.get('/needs/mine');
      setNeeds(data.needs);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [refresh]);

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

  const verified = organization?.status === 'verified';

  const header = (
    <View>
      <Text style={styles.title}>{organization?.name || 'My needs'}</Text>
      {!verified && (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>
            {organization?.status === 'rejected' ? 'Verification was rejected' : 'Waiting for verification'}
          </Text>
          <Text style={styles.bannerText}>
            {organization?.status === 'rejected'
              ? organization.rejectionReason || 'Please contact an administrator.'
              : 'An administrator must verify your organization before you can post needs.'}
          </Text>
        </View>
      )}
      {verified && <Button title="Post a need" onPress={() => navigation.navigate('PostNeed')} />}
      <ErrorText>{error}</ErrorText>
      <Text style={styles.section}>Your needs</Text>
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingTop: 60 }}
      data={needs}
      keyExtractor={(n) => n._id}
      ListHeaderComponent={header}
      ListEmptyComponent={!error ? <Text style={styles.empty}>You have not posted any needs yet.</Text> : null}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <StatusBadge status={item.status} />
          </View>
          <Text style={styles.line}>
            {item.itemName}: {item.quantityPledged} pledged, {item.quantityReceived} received, of {item.quantityRequested}{' '}
            {item.unit}
          </Text>
          <Text style={styles.small}>Needed by {formatDate(item.deadline)}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '800', color: colors.primary, marginBottom: 12 },
  banner: { backgroundColor: '#fff4d6', borderRadius: 10, padding: 14, marginBottom: 14 },
  bannerTitle: { fontWeight: '800', color: '#8a6100' },
  bannerText: { color: '#8a6100', marginTop: 4 },
  section: { fontSize: 18, fontWeight: '700', marginTop: 18, marginBottom: 10, color: colors.text },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 16, fontWeight: '700', flex: 1, marginRight: 8, color: colors.text },
  line: { marginTop: 8, color: colors.text },
  small: { color: colors.muted, fontSize: 13, marginTop: 4 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 20 },
});