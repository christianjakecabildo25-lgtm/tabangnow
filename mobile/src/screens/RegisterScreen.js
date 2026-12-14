import { useState } from 'react';
import { ScrollView, Text, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../api';
import { Input, Button, ErrorText, colors } from '../ui';

const ORG_TYPES = ['barangay', 'relief_group', 'school', 'association', 'other'];

function Chip({ label, active, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [role, setRole] = useState('donor');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('barangay');
  const [orgAddress, setOrgAddress] = useState('');
  const [orgContact, setOrgContact] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    if (name.trim().length < 2) return setError('Enter your name');
    if (!email.trim()) return setError('Enter your email');
    if (password.length < 8) return setError('Password must be at least 8 characters');
    if (role === 'org' && (!orgName.trim() || !orgAddress.trim())) {
      return setError('Enter the organization name and address');
    }

    const payload = { name: name.trim(), email: email.trim(), password, role };
    if (role === 'org') {
      payload.organization = {
        name: orgName.trim(),
        type: orgType,
        address: orgAddress.trim(),
        contactNumber: orgContact.trim(),
      };
    }

    setBusy(true);
    try {
      await register(payload);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.box} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Create account</Text>

      <Text style={styles.label}>I am a</Text>
      <View style={styles.row}>
        <Chip label="Donor" active={role === 'donor'} onPress={() => setRole('donor')} />
        <Chip label="Organization" active={role === 'org'} onPress={() => setRole('org')} />
      </View>

      <Input label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
      <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Input label="Password (8+ characters)" value={password} onChangeText={setPassword} secureTextEntry />

      {role === 'org' && (
        <View>
          <Text style={styles.section}>Organization details</Text>
          <Text style={styles.note}>An administrator must verify your organization before you can post needs.</Text>
          <Input label="Organization name" value={orgName} onChangeText={setOrgName} autoCapitalize="words" />
          <Text style={styles.label}>Type</Text>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            {ORG_TYPES.map((t) => (
              <Chip key={t} label={t.replace('_', ' ')} active={orgType === t} onPress={() => setOrgType(t)} />
            ))}
          </View>
          <Input label="Address" value={orgAddress} onChangeText={setOrgAddress} autoCapitalize="sentences" />
          <Input label="Contact number (optional)" value={orgContact} onChangeText={setOrgContact} keyboardType="phone-pad" />
        </View>
      )}

      <ErrorText>{error}</ErrorText>
      <Button title="Sign up" onPress={submit} loading={busy} />

      <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 20 }}>
        <Text style={styles.link}>Already have an account? Log in</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 24, paddingTop: 50, backgroundColor: colors.bg, flexGrow: 1 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 20, color: colors.text },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: colors.text },
  section: { fontSize: 18, fontWeight: '700', marginTop: 10, color: colors.text },
  note: { color: colors.muted, marginBottom: 12, marginTop: 4 },
  row: { flexDirection: 'row', marginBottom: 14 },
  chip: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600', textTransform: 'capitalize' },
  link: { color: colors.primary, fontWeight: '600', textAlign: 'center' },
});