import { useState, useCallback } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../../api';
import { colors, Button, ErrorText } from '../../ui';
import { StatusBadge, ProgressBar, formatDate } from '../../components';


const CATS = [
  ['', 'All'],
  ['food', 'Food'],
  ['clothing', 'Clothing'],
  ['school_supplies', 'School'],
  ['other', 'Other'],
];

export default function BrowseScreen({ navigation }) {
  const [needs, setNeeds] = useState([]);
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [n, s] = await Promise.all([
        api.get('/needs', { params: { q: applied || undefined, category: category || undefined } }),
        api.get('/needs/stats'),
      ]);
      setNeeds(n.data.needs);
      setStats(s.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [applied, category]);

  // Reload whenever this screen is shown or a filter changes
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

  const header = (
    <View>
      <Text style={styles.title}>Needs near you</Text>
            <Button title="Donate anything" icon="gift" onPress={() => navigation.navigate('Donate')} secondary />
      {stats && (
        <View style={styles.stats}>
          <Text style={styles.statsLine}>
            {stats.unitsReceived} received · {stats.unitsPledged} pledged of {stats.unitsRequested} requested
          </Text>
          <ProgressBar value={stats.unitsPledged} max={stats.unitsRequested} />
          <Text style={styles.statsSmall}>{stats.unitsShort} units still needed</Text>
        </View>
      )}
      <TextInput
        style={styles.search}
        placeholder="Search items or titles, then press enter"
        value={q}
        onChangeText={setQ}
        onSubmitEditing={() => setApplied(q.trim())}
        returnKeyType="search"
        autoCapitalize="none"
      />
      <View style={styles.chips}>
        {CATS.map(([value, label]) => (
          <TouchableOpacity
            key={label}
            onPress={() => setCategory(value)}
            style={[styles.chip, category === value && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === value && { color: '#fff' }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingTop: 60 }}
      data={needs}
      keyExtractor={(n) => n._id}
      ListHeaderComponent={header}
      ListEmptyComponent={!error ? <Text style={styles.empty}>No open needs found.</Text> : null}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      renderItem={({ item }) => (
        <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('NeedDetail', { id: item._id })}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <StatusBadge status={item.status} />
          </View>
          <Text style={styles.org}>{item.organization?.name}</Text>
          <Text style={styles.item}>
            {item.itemName}: {item.quantityPledged} of {item.quantityRequested} {item.unit} pledged
          </Text>
          <Text style={styles.small}>Needed by {formatDate(item.deadline)}</Text>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: colors.primary, marginBottom: 12 },
  stats: { backgroundColor: '#f3f8f5', borderRadius: 10, padding: 12, marginBottom: 12 },
  statsLine: { fontWeight: '700', color: colors.text },
  statsSmall: { color: colors.muted, fontSize: 13 },
  search: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 10,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  chip: {
    borderWidth: 1, borderColor: colors.primary, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 6, marginRight: 8, marginBottom: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600' },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 17, fontWeight: '700', flex: 1, marginRight: 8, color: colors.text },
  org: { color: colors.muted, marginTop: 2 },
  item: { marginTop: 8, color: colors.text },
  small: { color: colors.muted, fontSize: 13, marginTop: 4 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 30 },
});