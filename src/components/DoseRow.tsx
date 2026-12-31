import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/i18n/I18nProvider';
import { formatTime, isPast, timeKey } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Dose } from '@/lib/types';
import { ActionSheet, type SheetAction } from './ActionSheet';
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

  const [sheetOpen, setSheetOpen] = useState(false);
  const openActions = () => setSheetOpen(true);

  const actions: SheetAction[] = [
    state === 'taken'
      ? { label: t.undo, icon: 'undo-variant', onPress: () => set(null) }
      : { label: t.markTaken, icon: 'check-circle-outline', color: c.success, onPress: () => set('taken') },
    state === 'skipped'
      ? { label: t.undo, icon: 'undo-variant', onPress: () => set(null) }
      : { label: t.skip, icon: 'debug-step-over', color: c.warning, onPress: () => set('skipped') },
    {
      label: t.editMedication,
      icon: 'pencil-outline',
      onPress: () => router.push({ pathname: '/medication/[id]', params: { id: med.id } }),
    },
  ];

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
          numberOfLines={2}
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
      <ActionSheet
        visible={sheetOpen}
        title={med.name}
        subtitle={[formatTime(dose.time, locale), med.dosage].filter(Boolean).join('  ·  ')}
        actions={actions}
        cancelLabel={t.cancel}
        onClose={() => setSheetOpen(false)}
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
