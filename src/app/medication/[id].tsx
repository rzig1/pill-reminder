import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TimeChip } from '@/components/TimeChip';
import { Card, formIcons, Icon, PrimaryButton, SectionTitle } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { missingAlarmPermissions } from '@/lib/alarms';
import { newId, useStore } from '@/lib/store';
import { radius, useTheme } from '@/lib/theme';
import { ALL_DAYS, MED_COLORS, MED_FORMS, type Medication } from '@/lib/types';

/** Ask about missing alarm permissions at most once per app session. */
let setupPrompted = false;

const DEFAULT_TIMES = ['08:00', '13:00', '20:00', '22:00'];

/** Weekdays in display order: Monday first for French, Sunday first for English. */
function weekOrder(lang: string) {
  return lang === 'fr' ? [1, 2, 3, 4, 5, 6, 0] : ALL_DAYS;
}

export default function MedicationForm() {
  const c = useTheme();
  const { t, language } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getMed, saveMed, deleteMed } = useStore();
  const existing = id && id !== 'new' ? getMed(id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [dosage, setDosage] = useState(existing?.dosage ?? '');
  const [form, setForm] = useState(existing?.form ?? 'pill');
  const [quantity, setQuantity] = useState(existing?.quantity ?? 1);
  const [times, setTimes] = useState<string[]>(existing?.times ?? ['08:00']);
  const [days, setDays] = useState<number[]>(existing?.days ?? ALL_DAYS);
  const [color, setColor] = useState(existing?.color ?? MED_COLORS[0]);
  const [stock, setStock] = useState(existing?.stock != null ? String(existing.stock) : '');
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const everyDay = ALL_DAYS.every((d) => days.includes(d));

  const setTime = (i: number, v: string) =>
    setTimes((prev) => [...new Set(prev.map((x, j) => (j === i ? v : x)))].sort());

  const addTime = () => {
    const next = DEFAULT_TIMES.find((x) => !times.includes(x)) ?? '12:00';
    setTimes((prev) => [...new Set([...prev, next])].sort());
  };

  const toggleDay = (d: number) =>
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  const onSave = () => {
    if (!name.trim()) return Alert.alert(t.nameRequired);
    if (times.length === 0) return Alert.alert(t.timeRequired);
    if (days.length === 0) return Alert.alert(t.dayRequired);
    const parsedStock = parseInt(stock, 10);
    const med: Medication = {
      id: existing?.id ?? newId(),
      name: name.trim(),
      dosage: dosage.trim(),
      form,
      quantity,
      times,
      days,
      color,
      stock: Number.isFinite(parsedStock) && parsedStock >= 0 ? parsedStock : null,
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? Date.now(),
    };
    saveMed(med);
    router.back();
    // Without these permissions Android shows only a plain notification instead of the full-screen alarm.
    const missing = missingAlarmPermissions();
    if (missing > 0 && !setupPrompted) {
      setupPrompted = true;
      Alert.alert(t.alarmSetupTitle, t.alarmSetupPrompt, [
        { text: t.later, style: 'cancel' },
        { text: t.setUp, onPress: () => router.push('/settings') },
      ]);
    }
  };

  const onDelete = () => {
    if (!existing) return;
    Alert.alert(t.deleteConfirmTitle, t.deleteConfirmBody(existing.name), [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.delete,
        style: 'destructive',
        onPress: () => {
          deleteMed(existing.id);
          router.back();
        },
      },
    ]);
  };

  const inputStyle = [styles.input, { backgroundColor: c.input, color: c.text }];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Stack.Screen
        options={{
          title: existing ? t.editMedication : t.newMedication,
          headerRight: existing
            ? () => (
                <Pressable onPress={onDelete} hitSlop={10} accessibilityLabel={t.delete}>
                  <Icon name="trash-can-outline" size={24} color={c.danger} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <ScrollView
        contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={styles.cardPad}>
          <Label text={t.name} />
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t.namePlaceholder}
            placeholderTextColor={c.textTertiary}
            style={inputStyle}
            autoFocus={!existing}
            testID="med-name"
            returnKeyType="next"
          />
          <Label text={t.dosage} />
          <TextInput
            value={dosage}
            onChangeText={setDosage}
            placeholder={t.dosagePlaceholder}
            testID="med-dosage"
            placeholderTextColor={c.textTertiary}
            style={inputStyle}
          />
        </Card>

        <SectionTitle>{t.form}</SectionTitle>
        <Card style={styles.cardPad}>
          <View style={styles.wrap}>
            {MED_FORMS.map((f) => {
              const active = f === form;
              return (
                <Pressable
                  key={f}
                  onPress={() => setForm(f)}
                  style={[styles.formChip, { backgroundColor: active ? color : c.input }]}
                >
                  <Icon name={formIcons[f]} size={18} color={active ? '#fff' : c.textSecondary} />
                  <Text style={{ color: active ? '#fff' : c.text, fontWeight: '600' }}>{t.forms[f]}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.stepperRow, { borderTopColor: c.border }]}>
            <Text style={[styles.rowLabel, { color: c.text }]}>{t.quantity}</Text>
            <View style={styles.stepper}>
              <StepBtn icon="minus" onPress={() => setQuantity((q) => Math.max(1, q - 1))} />
              <Text style={[styles.stepValue, { color: c.text }]}>{quantity}</Text>
              <StepBtn icon="plus" onPress={() => setQuantity((q) => Math.min(20, q + 1))} />
            </View>
          </View>
        </Card>

        <SectionTitle>{`${t.times} · ${t.timesPerDay(times.length)}`}</SectionTitle>
        <Card style={styles.cardPad}>
          <View style={styles.wrap}>
            {times.map((time, i) => (
              <TimeChip
                key={time}
                value={time}
                color={color}
                onChange={(v) => setTime(i, v)}
                onRemove={times.length > 1 ? () => setTimes((p) => p.filter((x) => x !== time)) : undefined}
              />
            ))}
            {times.length < 8 && (
              <Pressable onPress={addTime} style={[styles.addTime, { borderColor: c.border }]}>
                <Icon name="plus" size={16} color={c.primary} />
                <Text style={{ color: c.primary, fontWeight: '600' }}>{t.addTime}</Text>
              </Pressable>
            )}
          </View>
        </Card>

        <SectionTitle>{t.repeat}</SectionTitle>
        <Card style={styles.cardPad}>
          <Pressable onPress={() => setDays(everyDay ? [] : ALL_DAYS)} style={styles.everyDayRow}>
            <Text style={[styles.rowLabel, { color: c.text }]}>{t.everyDay}</Text>
            <View
              style={[
                styles.switchTrack,
                { backgroundColor: everyDay ? color : c.input, alignItems: everyDay ? 'flex-end' : 'flex-start' },
              ]}
            >
              <View style={styles.switchThumb} />
            </View>
          </Pressable>
          <View style={styles.days}>
            {weekOrder(language).map((d) => {
              const active = days.includes(d);
              return (
                <Pressable
                  key={d}
                  onPress={() => toggleDay(d)}
                  style={[styles.day, { backgroundColor: active ? color : c.input }]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active }}
                >
                  <Text style={{ color: active ? '#fff' : c.textSecondary, fontWeight: '700', fontSize: 12 }}>
                    {t.weekdaysShort[d]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <SectionTitle>{t.color}</SectionTitle>
        <Card style={styles.cardPad}>
          <View style={styles.colors}>
            {MED_COLORS.map((col) => (
              <Pressable
                key={col}
                onPress={() => setColor(col)}
                style={[styles.color, { backgroundColor: col, borderColor: col === color ? c.text : 'transparent' }]}
              >
                {col === color && <Icon name="check" size={18} color="#fff" />}
              </Pressable>
            ))}
          </View>
        </Card>

        <SectionTitle>{t.stock}</SectionTitle>
        <Card style={styles.cardPad}>
          <TextInput
            value={stock}
            onChangeText={(v) => setStock(v.replace(/[^0-9]/g, ''))}
            placeholder="—"
            placeholderTextColor={c.textTertiary}
            keyboardType="number-pad"
            style={inputStyle}
          />
          <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: 6 }}>{t.stockHint}</Text>
        </Card>

        <SectionTitle>{t.notes}</SectionTitle>
        <Card style={styles.cardPad}>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder={t.notesPlaceholder}
            placeholderTextColor={c.textTertiary}
            style={[inputStyle, { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }]}
            multiline
          />
        </Card>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom, backgroundColor: c.background }]}>
        <PrimaryButton label={t.save} onPress={onSave} color={color} testID="save-med" />
      </View>
    </KeyboardAvoidingView>
  );
}

function Label({ text }: { text: string }) {
  const c = useTheme();
  return <Text style={[styles.label, { color: c.textSecondary }]}>{text}</Text>;
}

function StepBtn({ icon, onPress }: { icon: 'plus' | 'minus'; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.input }]}>
      <Icon name={icon} size={18} color={c.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardPad: { padding: 16 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 4 },
  input: { borderRadius: 14, paddingHorizontal: 14, height: 48, fontSize: 16, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 16, fontWeight: '500', flex: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 18, fontWeight: '700', minWidth: 20, textAlign: 'center' },
  addTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  everyDayRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  switchTrack: { width: 48, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  switchThumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  // Share the row so all seven fit on narrow phones, but stay round.
  day: { flex: 1, maxWidth: 44, aspectRatio: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  colors: { flexDirection: 'row', justifyContent: 'space-between' },
  color: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  footer: { paddingHorizontal: 16, paddingTop: 8 },
});
