import { createElement } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from './ui';

const pad = (n) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Browser version: the browser's own calendar popup
export default function DateField({ label, value, onChange }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {createElement('input', {
        type: 'date',
        value: value || '',
        min: today(),
        onChange: (e) => onChange(e.target.value),
        style: {
          padding: '10px 12px',
          fontSize: 16,
          border: `1px solid ${colors.border}`,
          borderRadius: 8,
          width: '100%',
          boxSizing: 'border-box',
          fontFamily: 'inherit',
          color: colors.text,
          backgroundColor: '#fff',
        },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: colors.text },
});