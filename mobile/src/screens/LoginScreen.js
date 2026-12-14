import { useState } from 'react';
import { ScrollView, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../api';
import { Input, Button, ErrorText, colors } from '../ui';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.box} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>TabangNow</Text>
      <Text style={styles.sub}>Verified community aid, from pledge to receipt</Text>

      <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Your password" />
      <ErrorText>{error}</ErrorText>
      <Button title="Log in" onPress={submit} loading={busy} />

      <TouchableOpacity onPress={() => navigation.navigate('Register')} style={{ marginTop: 20 }}>
        <Text style={styles.link}>No account yet? Create one</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 24, paddingTop: 70, backgroundColor: colors.bg, flexGrow: 1 },
  title: { fontSize: 32, fontWeight: '800', color: colors.primary },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 30 },
  link: { color: colors.primary, fontWeight: '600', textAlign: 'center' },
});