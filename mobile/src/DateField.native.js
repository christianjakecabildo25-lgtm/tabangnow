import { useState } from 'react';
import { Platform, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors } from './ui';

const pad = (n) => String(n).padStart(2, '0');
const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? new Date(`${s}T12:00:00`) : null);

// Phone version: tap the field to open the date picker
export default function DateField({ label, value, onChange }) {
  const [show, setShow] = useState(false);
  const selected = parse(value);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(Date.now() + 86400000);

  const handle = (event, date) => {
    if (Platform.OS === 'android') setShow(false);
    if (event.type === 'set' && date) onChange(toStr(date));
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.input} onPress={() => setShow(!show)}>
        <Text style={selected ? styles.value : styles.placeholder}>
          {selected
            ? selected.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
            : 'Choose a date'}
        </Text>
      </TouchableOpacity>

      {show && (
        <View>
          <DateTimePicker
            value={selected || tomorrow}
            mode="date"
            minimumDate={today}
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={handle}
          />
          {Platform.OS === 'ios' && (
            <TouchableOpacity onPress={() => setShow(false)} style={{ alignSelf: 'flex-end', padding: 8 }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Done</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  value: { fontSize: 16, color: colors.text },
  placeholder: { fontSize: 16, color: '#999' },
});