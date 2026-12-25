import { router } from 'expo-router';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/i18n/I18nProvider';
import { formatTime, isPast, timeKey } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Dose } from '@/lib/types';
import { CheckCircle, Icon, MedBadge } from './ui';

export function DoseRow({ dose }: { dose: Dose }) {
  const c = useTheme();
  const { t, locale } = useI18n();
  const { setDoseStatus } = useStore();
  const { med, log } = dose;
  const state = log?.status ?? 'pending';
  const missed = state === 'pending' && isPast(dose);
  const done = state !== 'pending';

  const set = (s: 'taken' | 'skipped' | null) => setDoseStatus(med.id, dose.date, dose.time, s);

  const openActions = () => {
    const options = [
      state === 'taken' ? t.undo : t.markTaken,
      state === 'skipped' ? t.undo : t.skip,
      t.editMedication,
      t.cancel,
    ];
    const handle = (i: number) => {
      if (i === 0) set(state === 'taken' ? null : 'taken');
      if (i === 1) set(state === 'skipped' ? null : 'skipped');
      if (i === 2) router.push({ pathname: '/medication/[id]', params: { id: med.id } });
    };
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 3, title: med.name }, handle);
    } else {
      Alert.alert(
        med.name,
        undefined,
        [
          { text: options[2], onPress: () => handle(2) },
          { text: options[1], onPress: () => handle(1) },
          { text: options[0], onPress: () => handle(0) },
        ],
        { cancelable: true },
      );
    }
  };

  let subtitle = [med.dosage, `× ${med.quantity}`].filter(Boolean).join('  ');
  if (log?.status === 'taken') subtitle = t.takenAt(formatTime(timeKey(new Date(log.at)), locale));
  if (log?.status === 'skipped') subtitle = t.skipped;

  return (
    <Pressable
      onPress={openActions}
      onLongPress={openActions}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.overlay }]}
    >
      <MedBadge form={med.form} color={med.color} />
      <View style={styles.body}>
        <Text
          style={[styles.name, { color: done ? c.textTertiary : c.text }, state === 'taken' && styles.strike]}
          numberOfLines={1}
        >
          {med.name}
        </Text>
        <View style={styles.metaRow}>
          <Icon name="clock-outline" size={14} color={missed ? c.danger : c.textSecondary} />
          <Text style={[styles.meta, { color: missed ? c.danger : c.textSecondary }]}>
            {formatTime(dose.time, locale)}
            {missed ? ` · ${t.missed}` : ''}
          </Text>
        </View>
        <Text style={[styles.meta, { color: c.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <CheckCircle
        state={state}
        color={med.color}
        accessibilityLabel={t.markTaken}
        testID={`check-${med.name}-${dose.time}`}
        onPress={() => set(state === 'pending' ? 'taken' : null)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 14 },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600' },
  strike: { textDecorationLine: 'line-through' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { fontSize: 13 },
});
