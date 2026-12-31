import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/i18n/I18nProvider';
import { formatTime } from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import { ALL_DAYS, LOW_STOCK_THRESHOLD, type Medication } from '@/lib/types';
import { Icon, MedBadge } from './ui';

export function MedRow({ med }: { med: Medication }) {
  const c = useTheme();
  const { t, locale } = useI18n();
  const everyDay = ALL_DAYS.every((d) => med.days.includes(d));
  const days = everyDay ? t.everyDay : [...med.days].sort().map((d) => t.weekdaysShort[d]).join(', ');
  const low = med.stock !== null && med.stock <= LOW_STOCK_THRESHOLD;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/medication/[id]', params: { id: med.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.overlay }]}
    >
      <MedBadge form={med.form} color={med.color} />
      <View style={styles.body}>
        <Text style={[styles.name, { color: c.text }]} numberOfLines={2}>
          {med.name}
        </Text>
        {!!med.dosage && (
          <Text style={[styles.meta, { color: c.textSecondary, fontWeight: '600' }]} numberOfLines={1}>
            {med.dosage}
          </Text>
        )}
        <Text style={[styles.meta, { color: c.textSecondary }]} numberOfLines={1}>
          {med.times.map((x) => formatTime(x, locale)).join(' · ')}
        </Text>
        <Text style={[styles.meta, { color: c.textSecondary }]} numberOfLines={1}>
          {days}
        </Text>
        {med.stock !== null && (
          <Text style={[styles.meta, { color: low ? c.warning : c.textSecondary, fontWeight: low ? '600' : '400' }]}>
            {low ? t.lowStock(med.stock) : t.inStock(med.stock)}
          </Text>
        )}
      </View>
      <Icon name="chevron-right" size={22} color={c.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 14 },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600' },
  meta: { fontSize: 13 },
});
