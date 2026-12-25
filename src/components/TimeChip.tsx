import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/i18n/I18nProvider';
import { formatTime, timeKey, timeToDate } from '@/lib/dates';
import { radius, useTheme } from '@/lib/theme';
import { Icon } from './ui';

/** A time pill that opens the native time picker. Long values are "HH:MM". */
export function TimeChip({
  value,
  color,
  onChange,
  onRemove,
}: {
  value: string;
  color: string;
  onChange: (v: string) => void;
  onRemove?: () => void;
}) {
  const c = useTheme();
  const { t, locale, language } = useI18n();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(() => timeToDate(value));

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: timeToDate(value),
        mode: 'time',
        is24Hour: language === 'fr',
        onValueChange: (_e, date) => onChange(timeKey(date)),
      });
    } else {
      setDraft(timeToDate(value));
      setIosOpen(true);
    }
  };

  return (
    <View style={[styles.chip, { backgroundColor: color + '1F' }]}>
      <Pressable onPress={open} style={styles.chipMain} hitSlop={6}>
        <Icon name="clock-outline" size={16} color={color} />
        <Text style={[styles.chipText, { color }]}>{formatTime(value, locale)}</Text>
      </Pressable>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={t.delete}>
          <Icon name="close" size={16} color={color} />
        </Pressable>
      )}

      {Platform.OS === 'ios' && (
        <Modal visible={iosOpen} transparent animationType="fade" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setIosOpen(false)}>
            <Pressable style={[styles.sheet, { backgroundColor: c.card }]}>
              <DateTimePicker
                value={draft}
                mode="time"
                display="spinner"
                locale={locale}
                onValueChange={(_e, d) => setDraft(d)}
              />
              <View style={styles.sheetButtons}>
                <Pressable onPress={() => setIosOpen(false)} style={styles.sheetBtn}>
                  <Text style={{ color: c.textSecondary, fontSize: 16, fontWeight: '600' }}>{t.cancel}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onChange(timeKey(draft));
                    setIosOpen(false);
                  }}
                  style={styles.sheetBtn}
                >
                  <Text style={{ color: c.primary, fontSize: 16, fontWeight: '700' }}>{t.save}</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  chipMain: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { fontSize: 16, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', padding: 12 },
  sheet: { borderRadius: radius.card, padding: 12 },
  sheetButtons: { flexDirection: 'row', justifyContent: 'space-around' },
  sheetBtn: { padding: 14, flex: 1, alignItems: 'center' },
});
