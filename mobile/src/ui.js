import { Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const colors = {
  primary: '#0B7A5B',
  text: '#1a1a1a',
  muted: '#666',
  border: '#d0d5d2',
  error: '#c0392b',
  bg: '#ffffff',
};

export function Input({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} placeholderTextColor="#999" autoCapitalize="none" {...props} />
    </View>
  );
}

export function Button({ title, onPress, loading, secondary, icon }) {
  const fg = secondary ? colors.primary : '#fff';
  return (
    <TouchableOpacity
      style={[styles.button, secondary && styles.buttonSecondary]}
      onPress={onPress}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.btnRow}>
          {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
          <Text style={[styles.buttonText, secondary && { color: colors.primary }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// Errors are shown as text on the screen (Alert.alert does not work in the browser)
export function ErrorText({ children }) {
  return children ? <Text style={styles.error}>{children}</Text> : null;
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#fff',
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  buttonSecondary: { backgroundColor: '#fff' },
  btnRow: { flexDirection: 'row', alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  error: { color: colors.error, marginBottom: 12, fontSize: 14 },
});