import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './ui';

// Which icon goes with which tile
const TILE_ICONS = {
  Users: 'people',
  'Verified organizations': 'shield-checkmark',
  'Waiting for verification': 'time',
  'Open needs': 'megaphone',
  Pledges: 'heart',
  'Units received': 'cube',
  'Needs posted': 'clipboard',
  'Units requested': 'flag',
  'Units pledged': 'hand-left',
  'Waiting for your scan': 'qr-code',
  'Offers to review': 'gift',
  'Pledges made': 'heart',
  'Organizations helped': 'business',
  'In progress': 'hourglass',
};

export function Tile({ label, value }) {
  return (
    <View style={styles.tile}>
      <View style={styles.iconWrap}>
        <Ionicons name={TILE_ICONS[label] || 'ellipse'} size={20} color={colors.primary} />
      </View>
      <Text style={styles.tileValue}>{Number(value).toLocaleString()}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

// Shows each figure as a label and a number (no bars)
export function BarChart({ title, bars }) {
  const empty = bars.every((b) => b.value === 0);
  return (
    <View style={styles.chart}>
      <Text style={styles.chartTitle}>{title}</Text>
      {empty && <Text style={styles.none}>No data yet</Text>}
      {bars.map((b) => (
        <View key={b.label} style={styles.row}>
          <Text style={styles.label}>{b.label}</Text>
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
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#dcefe6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  tileValue: { fontSize: 28, fontWeight: '800', color: colors.primary },
  tileLabel: { color: colors.muted, marginTop: 2, fontSize: 13 },
  chart: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, marginBottom: 14 },
  chartTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 8 },
  none: { color: colors.muted, fontStyle: 'italic', marginBottom: 6 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: '#eef1ef',
  },
  label: { flex: 1, fontSize: 14, color: colors.text, textTransform: 'capitalize' },
  value: { fontWeight: '700', fontSize: 14, color: colors.text },
});