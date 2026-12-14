import { View, Text, StyleSheet } from 'react-native';
import { colors } from './ui';

export function Tile({ label, value }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{Number(value).toLocaleString()}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

export function BarChart({ title, bars }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const empty = bars.every((b) => b.value === 0);
  return (
    <View style={styles.chart}>
      <Text style={styles.chartTitle}>{title}</Text>
      {empty && <Text style={styles.none}>No data yet</Text>}
      {bars.map((b) => (
        <View key={b.label} style={styles.row}>
          <Text style={styles.label} numberOfLines={1}>
            {b.label}
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(b.value / max) * 100}%` }]} />
          </View>
          <Text style={styles.value}>{b.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '48%',
    backgroundColor: '#f3f8f5',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  tileValue: { fontSize: 28, fontWeight: '800', color: colors.primary },
  tileLabel: { color: colors.muted, marginTop: 2, fontSize: 13 },
  chart: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, marginBottom: 14 },
  chartTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 10 },
  none: { color: colors.muted, fontStyle: 'italic', marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  label: { width: 105, fontSize: 13, color: colors.text, textTransform: 'capitalize' },
  track: { flex: 1, height: 12, backgroundColor: '#e6ebe8', borderRadius: 6, overflow: 'hidden' },
  fill: { height: 12, backgroundColor: colors.primary, borderRadius: 6 },
  value: { width: 40, textAlign: 'right', fontWeight: '700', fontSize: 13, color: colors.text },
});