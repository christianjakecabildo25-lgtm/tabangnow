import { useState, useCallback } from 'react';
import { ScrollView, View, Text, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { errorMessage } from '../api';
import { useAuth } from '../AuthContext';
import { colors, ErrorText } from '../ui';
import { Tile, BarChart } from '../charts';

const HEADING = {
  donor: 'My impact',
  org: 'Organization dashboard',
  admin: 'System dashboard',
};

export default function DashboardScreen() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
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
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.box}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.title}>{HEADING[user.role] || 'Dashboard'}</Text>
      <Text style={styles.sub}>Pull down to refresh</Text>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Text style={styles.sub}>Loading...</Text>}

      {data && (
        <View>
          <View style={styles.tiles}>
            {data.tiles.map((t) => (
              <Tile key={t.label} label={t.label} value={t.value} />
            ))}
          </View>
          {data.charts.map((c) => (
            <BarChart key={c.title} title={c.title} bars={c.bars} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 16, paddingTop: 60 },
  title: { fontSize: 26, fontWeight: '800', color: colors.primary },
  sub: { color: colors.muted, marginBottom: 14, marginTop: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});