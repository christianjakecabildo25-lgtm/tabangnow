import { useState } from 'react';
import { ScrollView, Text, StyleSheet, TouchableOpacity, View } from 'react-native';
import api, { errorMessage } from '../../api';
import { colors, Input, Button, ErrorText } from '../../ui';
import DateField from '../../DateField';

const CATS = [
  ['food', 'Food'],
  ['clothing', 'Clothing'],
  ['school_supplies', 'School supplies'],
  ['other', 'Other'],
];

export default function PostNeedScreen({ navigation }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('food');
  const [itemName, setItemName] = useState('');
  const [unit, setUnit] = useState('');
  const [quantity, setQuantity] = useState('');
  const [deadline, setDeadline] = useState('');
  const [dropOff, setDropOff] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    if (title.trim().length < 3) return setError('Enter a title (at least 3 characters)');
    if (!itemName.trim()) return setError('Enter the item name');
    if (!unit.trim()) return setError('Enter the unit, for example kg, pcs or boxes');
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) return setError('Quantity must be a whole number of 1 or more');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return setError('Choose the date the items are needed by');

    const when = new Date(`${deadline}T23:59:59`);
    if (Number.isNaN(when.getTime())) return setError('That date is not valid');

    setBusy(true);
    try {
      await api.post('/needs', {
        title: title.trim(),
        category,
        itemName: itemName.trim(),
        unit: unit.trim(),
        quantityRequested: qty,
        deadline: when.toISOString(),
        dropOffAddress: dropOff.trim() || undefined,
        description: description.trim() || undefined,
      });
      navigation.goBack();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.box} keyboardShouldPersistTaps="handled">
      <Input label="Title" value={title} onChangeText={setTitle} autoCapitalize="sentences" placeholder="Blankets for typhoon victims" />

      <Text style={styles.label}>Category</Text>
      <View style={styles.chips}>
        {CATS.map(([value, label]) => (
          <TouchableOpacity
            key={value}
            onPress={() => setCategory(value)}
            style={[styles.chip, category === value && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === value && { color: '#fff' }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Input label="Item name" value={itemName} onChangeText={setItemName} autoCapitalize="sentences" placeholder="Blanket" />
      <Input label="Unit" value={unit} onChangeText={setUnit} placeholder="pcs, kg, boxes" />
      <Input label="Quantity needed" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
      <DateField label="Needed by" value={deadline} onChange={setDeadline} />
      <Input label="Drop-off address (optional)" value={dropOff} onChangeText={setDropOff} autoCapitalize="sentences" />
      <Input label="Description (optional)" value={description} onChangeText={setDescription} autoCapitalize="sentences" multiline />

      <ErrorText>{error}</ErrorText>
      <Button title="Post need" onPress={submit} loading={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { padding: 20, backgroundColor: colors.bg, flexGrow: 1 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14 },
  chip: {
    borderWidth: 1, borderColor: colors.primary, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8, marginRight: 8, marginBottom: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600' },
});