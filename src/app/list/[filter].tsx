import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DoseList } from '@/components/DoseList';
import { MedRow } from '@/components/MedRow';
import { Card, Divider } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { dosesForDay, isPast } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Filter = 'today' | 'all' | 'completed' | 'missed';

export default function ListScreen() {
  const c = useTheme();
  const { t } = useI18n();
  const { meds, logs } = useStore();
  const insets = useSafeAreaInsets();
  const { filter = 'today' } = useLocalSearchParams<{ filter: Filter }>();

  const titles: Record<Filter, string> = {
    today: t.today,
    all: t.allMeds,
    completed: t.completed,
    missed: t.missed,
  };

  const doses = useMemo(() => {
    const now = new Date();
    const all = dosesForDay(meds, logs, now);
    if (filter === 'completed') return all.filter((d) => d.log?.status === 'taken');
    if (filter === 'missed') return all.filter((d) => !d.log && isPast(d, now));
    return all;
  }, [meds, logs, filter]);

  const sortedMeds = useMemo(() => [...meds].sort((a, b) => a.name.localeCompare(b.name)), [meds]);

  return (
    <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 40 + insets.bottom }}>
      <Stack.Screen options={{ title: titles[filter] ?? '' }} />
      {filter === 'all' ? (
        sortedMeds.length === 0 ? (
          <Card style={{ padding: 24 }}>
            <Text style={{ color: c.textSecondary, textAlign: 'center' }}>{t.nothingHere}</Text>
          </Card>
        ) : (
          <Card>
            {sortedMeds.map((m, i) => (
              <View key={m.id}>
                {i > 0 && <Divider />}
                <MedRow med={m} />
              </View>
            ))}
          </Card>
        )
      ) : (
        <DoseList doses={doses} empty={filter === 'today' ? t.nothingToday : t.nothingHere} />
      )}
    </ScrollView>
  );
}
