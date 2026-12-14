import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './ui';

const STATUS = {
  open: { label: 'Open', bg: '#e3f4ec', fg: '#0B7A5B', icon: 'ellipse' },
  partially_pledged: { label: 'Partly pledged', bg: '#fff4d6', fg: '#8a6100', icon: 'contrast' },
  fully_pledged: { label: 'Fully pledged', bg: '#e1ecff', fg: '#1f4fa3', icon: 'lock-closed' },
  fulfilled: { label: 'Fulfilled', bg: '#d9f2e0', fg: '#176b32', icon: 'trophy' },
  expired: { label: 'Expired', bg: '#eee', fg: '#666', icon: 'alarm' },
  closed: { label: 'Closed', bg: '#eee', fg: '#666', icon: 'close-circle' },
  offered: { label: 'Offered', bg: '#e1ecff', fg: '#1f4fa3', icon: 'gift' },
  pledged: { label: 'Pledged', bg: '#fff4d6', fg: '#8a6100', icon: 'time' },
  collected: { label: 'Collected', bg: '#e1ecff', fg: '#1f4fa3', icon: 'cube' },
  delivered: { label: 'Delivered', bg: '#efe2fb', fg: '#6a2ca3', icon: 'car' },
  received: { label: 'Received', bg: '#d9f2e0', fg: '#176b32', icon: 'checkmark-circle' },
  declined: { label: 'Declined', bg: '#fde4e1', fg: '#b03a2e', icon: 'close-circle' },
  cancelled: { label: 'Cancelled', bg: '#fde4e1', fg: '#b03a2e', icon: 'close-circle' },
  pending: { label: 'Pending', bg: '#fff4d6', fg: '#8a6100', icon: 'time' },
  verified: { label: 'Verified', bg: '#d9f2e0', fg: '#176b32', icon: 'shield-checkmark' },
  rejected: { label: 'Rejected', bg: '#fde4e1', fg: '#b03a2e', icon: 'close-circle' },
};

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, bg: '#eee', fg: '#444', icon: 'ellipse' };
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <Ionicons name={s.icon} size={13} color={s.fg} style={{ marginRight: 4 }} />
      <Text style={[styles.badgeText, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

export function ProgressBar({ value, max }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct}%` }]} />
    </View>
  );
}

export const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : '');

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 12, fontWeight: '700' },
  track: { height: 8, backgroundColor: '#e6ebe8', borderRadius: 4, overflow: 'hidden', marginVertical: 6 },
  fill: { height: 8, backgroundColor: colors.primary },
});