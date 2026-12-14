import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet, View, TouchableOpacity } from 'react-native';
import api, { errorMessage } from '../../api';
import { colors, Input, Button, ErrorText } from '../../ui';
import { StatusBadge, formatDate } from '../../components';

const COMMON_UNITS = ['pcs', 'kg', 'boxes', 'packs'];

export default function NeedDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const [need, setNeed] = useState(null);
  const [itemName, setItemName] = useState('');
  const [unit, setUnit] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get(`/needs/${id}`)
      .then((res) => {
        setNeed(res.data.need);
        // Start from what was requested; the donor can change anything
        setItemName(res.data.need.itemName);
        setUnit(res.data.need.unit);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  const submit = async () => {
    setError('');
    if (!itemName.trim()) return setError('Enter what you want to donate');
    if (!unit.trim()) return setError('Enter a unit, for example pcs or kg');
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) return setError('How many must be a whole number of 1 or more');

    setBusy(true);
    try {
      const { data } = await api.post('/donations', {
        organization: need.organization._id,
        forNeed: need._id,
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

  if (!need) {
    return (
      <View style={styles.box}>
        <ErrorText>{error}</ErrorText>
        {!error && <Text>Loading...</Text>}
      </View>
    );
  }

  const open = !['closed', 'expired'].includes(need.status);
  const left = Math.max(0, need.quantityRequested - need.quantityPledged);
  const units = [need.unit, ...COMMON_UNITS.filter((u) => u !== need.unit)];

  return (
    <ScrollView contentContainerStyle={styles.box} keyboardShouldPersistTaps="handled">
      <StatusBadge status={need.status} />
      <Text style={styles.title}>{need.title}</Text>
      <Text style={styles.org}>
        {need.organization?.name} · {need.organization?.address}
      </Text>

      <Text style={styles.line}>
        Requested: {need.quantityRequested} {need.unit} of {need.itemName}
      </Text>
      <Text style={styles.line}>Received so far: {need.quantityReceived} {need.unit}</Text>
      <Text style={styles.line}>Needed by: {formatDate(need.deadline)}</Text>
      <Text style={styles.line}>Drop-off: {need.dropOffAddress || 'Ask the organization'}</Text>
      {need.description ? <Text style={styles.desc}>{need.description}</Text> : null}

      {open ? (
        <View style={styles.form}>
          <Text style={styles.section}>Donate to this request</Text>
          <Text style={styles.note}>
            They asked for {need.itemName} ({left} {need.unit} still needed), but you can give anything, in any amount.
            The organization accepts your offer before you bring it.
          </Text>

          <Input label="What are you donating?" value={itemName} onChangeText={setItemName} autoCapitalize="sentences" />

          <Text style={styles.label}>Unit</Text>
          <View style={styles.chips}>
            {units.map((u) => (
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
        </View>
      ) : (
        <Text style={styles.closed}>This request is closed. You can still donate to {need.organization?.name} from the Browse tab.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 20, backgroundColor: colors.bg, flexGrow: 1 },
  title: { fontSize: 24, fontWeight: '800', marginTop: 10, color: colors.text },
  org: { color: colors.muted, marginBottom: 14, marginTop: 2 },
  line: { fontSize: 15, marginTop: 4, color: colors.text },
  desc: { marginTop: 12, color: colors.text },
  form: { marginTop: 24, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 16 },
  section: { fontSize: 18, fontWeight: '700', color: colors.text },
  note: { color: colors.muted, marginBottom: 14, marginTop: 4 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  chip: {
    borderWidth: 1, borderColor: colors.primary, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, marginBottom: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600' },
  closed: { marginTop: 24, color: colors.muted, fontStyle: 'italic' },
});