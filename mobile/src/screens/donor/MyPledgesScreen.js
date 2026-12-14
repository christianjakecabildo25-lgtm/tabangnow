import { useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../../api';
import { colors, ErrorText } from '../../ui';
import { StatusBadge, formatDate } from '../../components';

export default function MyPledgesScreen({ navigation }) {
  const [pledges, setPledges] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/pledges/mine');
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
          <Text style={styles.title}>My pledges</Text>
          <ErrorText>{error}</ErrorText>
        </View>
      }
      ListEmptyComponent={!error ? <Text style={styles.empty}>You have not pledged anything yet.</Text> : null}
      renderItem={({ item }) => (
        <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('PledgeDetail', { id: item._id })}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>
              {item.quantity} {item.need?.unit} of {item.need?.itemName}
            </Text>
            <StatusBadge status={item.status} />
          </View>
          <Text style={styles.org}>For {item.organization?.name}</Text>
          <Text style={styles.small}>Pledged {formatDate(item.createdAt)}</Text>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: colors.primary, marginBottom: 12 },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 16, fontWeight: '700', flex: 1, marginRight: 8, color: colors.text },
  org: { color: colors.muted, marginTop: 4 },
  small: { color: colors.muted, fontSize: 13, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 30 },
});