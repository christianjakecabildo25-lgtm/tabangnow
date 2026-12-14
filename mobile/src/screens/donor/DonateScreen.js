import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet, TouchableOpacity, View } from 'react-native';
import api, { errorMessage } from '../../api';
import { colors, Input, Button, ErrorText } from '../../ui';

const UNITS = ['pcs', 'kg', 'boxes', 'packs'];

export default function DonateScreen({ navigation, route }) {
  const [orgs, setOrgs] = useState([]);
  // When opened from a need page, that organization is already chosen
  const [orgId, setOrgId] = useState(route?.params?.organizationId || '');
  const [itemName, setItemName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/organizations')
      .then((res) => setOrgs(res.data.organizations))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const submit = async () => {
    setError('');
    if (!orgId) return setError('Choose which organization you want to donate to');
    if (!itemName.trim()) return setError('Enter what you want to donate');
    if (!unit.trim()) return setError('Enter a unit, for example pcs or kg');
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) return setError('Quantity must be a whole number of 1 or more');

    setBusy(true);
    try {
      const { data } = await api.post('/donations', {
        organization: orgId,
        itemName: itemName.trim(),
        unit: unit.trim(),
        quantity: qty,
        note: note.trim() || undefined,
      });
      navigation.replace('PledgeDetail', { id: data.pledge._id });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.box} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>
        Give anything you like, in any amount. The organization will accept or decline your offer before you bring it.
      </Text>

      <Text style={styles.label}>Donate to</Text>
      {orgs.length === 0 && !error && <Text style={styles.muted}>No verified organizations yet.</Text>}
      {orgs.map((o) => (
        <TouchableOpacity
          key={o._id}
          onPress={() => setOrgId(o._id)}
          style={[styles.org, orgId === o._id && styles.orgActive]}
        >
          <Text style={styles.radio}>{orgId === o._id ? '●' : '○'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.orgName}>{o.name}</Text>
            <Text style={styles.orgAddr}>{o.address}</Text>
          </View>
        </TouchableOpacity>
      ))}

      <View style={{ height: 12 }} />
      <Input label="What are you donating?" value={itemName} onChangeText={setItemName} autoCapitalize="sentences" placeholder="Used clothes, canned goods, school bags..." />

      <Text style={styles.label}>Unit</Text>
      <View style={styles.chips}>
        {UNITS.map((u) => (
          <TouchableOpacity key={u} onPress={() => setUnit(u)} style={[styles.chip, unit === u && styles.chipActive]}>
            <Text style={[styles.chipText, unit === u && { color: '#fff' }]}>{u}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Input label="Or type your own unit" value={unit} onChangeText={setUnit} placeholder="pcs, kg, sacks..." />

      <Input label="How many?" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
      <Input label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" />

      <ErrorText>{error}</ErrorText>
      <Button title="Send donation offer" icon="gift" onPress={submit} loading={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 20, backgroundColor: colors.bg, flexGrow: 1 },
  intro: { color: colors.muted, marginBottom: 18 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: colors.text },
  muted: { color: colors.muted, marginBottom: 8 },
  org: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  orgActive: { borderColor: colors.primary, backgroundColor: '#f3f8f5' },
  radio: { fontSize: 20, color: colors.primary, marginRight: 10 },
  orgName: { fontWeight: '700', color: colors.text },
  orgAddr: { color: colors.muted, fontSize: 13, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  chip: {
    borderWidth: 1, borderColor: colors.primary, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, marginBottom: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600' },
});