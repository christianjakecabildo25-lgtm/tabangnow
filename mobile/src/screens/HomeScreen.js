import { View, Text, StyleSheet } from 'react-native';
import { useAuth } from '../AuthContext';
import { Button, colors } from '../ui';

export default function HomeScreen() {
  const { user, organization, logout } = useAuth();
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Welcome, {user.name}</Text>
      <Text style={styles.line}>Role: {user.role}</Text>
      <Text style={styles.line}>Email: {user.email}</Text>
      {organization && (
        <Text style={styles.line}>
          Organization: {organization.name} ({organization.status})
        </Text>
      )}
      <View style={{ marginTop: 30 }}>
        <Button title="Log out" onPress={logout} secondary />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, padding: 24, paddingTop: 80, backgroundColor: colors.bg },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 16, color: colors.primary },
  line: { fontSize: 16, marginBottom: 6, color: colors.text },
});