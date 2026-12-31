import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DoseList } from '@/components/DoseList';
import { Card, Icon, SectionTitle, type IconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { missingAlarmPermissions } from '@/lib/alarms';
import { dosesForDay, formatLongDate, isPast } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { radius, useTheme } from '@/lib/theme';

const TOOLBAR = 56;

/** Re-render every minute so "missed" states stay current. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function Home() {
  const c = useTheme();
  const { t, locale } = useI18n();
  const { meds, logs, ready } = useStore();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const now = useNow();
  const [scrollY] = useState(() => new Animated.Value(0));

  // One UI: the top third of the screen is a "viewing area" with a large title.
  const heroHeight = Math.round(Math.max(220, height * 0.26));
  const collapse = heroHeight - TOOLBAR;

  const doses = useMemo(() => dosesForDay(meds, logs, now), [meds, logs, now]);
  const taken = doses.filter((d) => d.log?.status === 'taken');
  const missed = doses.filter((d) => !d.log && isPast(d, now));
  const remaining = doses.filter((d) => !d.log).length;

  const heroOpacity = scrollY.interpolate({ inputRange: [0, collapse * 0.6], outputRange: [1, 0], extrapolate: 'clamp' });
  const barTitleOpacity = scrollY.interpolate({
    inputRange: [collapse * 0.6, collapse],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const tiles: { key: string; label: string; count: number; icon: IconName; color: string }[] = [
    { key: 'today', label: t.today, count: doses.length, icon: 'calendar-today', color: '#3E7BFA' },
    { key: 'all', label: t.allMeds, count: meds.length, icon: 'pill', color: '#8E4EC6' },
    { key: 'completed', label: t.completed, count: taken.length, icon: 'check-circle-outline', color: '#30A46C' },
    { key: 'missed', label: t.missed, count: missed.length, icon: 'alert-circle-outline', color: '#E5484D' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {/* Collapsed toolbar */}
      <View style={[styles.toolbar, { paddingTop: insets.top, height: TOOLBAR + insets.top, backgroundColor: c.background }]}>
        <Animated.Text style={[styles.toolbarTitle, { color: c.text, opacity: barTitleOpacity }]} numberOfLines={1}>
          {t.appName}
        </Animated.Text>
        <Pressable testID="open-settings" onPress={() => router.push('/settings')} hitSlop={10} style={styles.toolbarBtn} accessibilityLabel={t.settings}>
          <Icon name="cog-outline" size={24} color={c.text} />
        </Pressable>
      </View>

      <Animated.ScrollView
        contentContainerStyle={{ paddingTop: insets.top + TOOLBAR, paddingHorizontal: 12, paddingBottom: 120 + insets.bottom }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        snapToOffsets={[0, collapse]}
        snapToEnd={false}
        decelerationRate="fast"
      >
        <Animated.View style={[styles.hero, { height: collapse, opacity: heroOpacity }]}>
          <Text style={[styles.heroTitle, { color: c.text }]}>{t.appName}</Text>
          <Text style={[styles.heroSub, { color: c.textSecondary }]}>{formatLongDate(now, locale)}</Text>
          {ready && meds.length > 0 && (
            <Text style={[styles.heroSub, { color: remaining === 0 ? c.success : c.primary, fontWeight: '600' }]}>
              {t.dosesLeftToday(remaining)}
            </Text>
          )}
        </Animated.View>

        <View style={styles.grid}>
          {tiles.map((tile) => (
            <Pressable
              key={tile.key}
              onPress={() => router.push({ pathname: '/list/[filter]', params: { filter: tile.key } })}
              style={({ pressed }) => [styles.tile, { backgroundColor: c.card, opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.tileTop}>
                <View style={[styles.tileIcon, { backgroundColor: tile.color }]}>
                  <Icon name={tile.icon} size={20} color="#fff" />
                </View>
                <Text style={[styles.tileCount, { color: c.text }]}>{tile.count}</Text>
              </View>
              <Text style={[styles.tileLabel, { color: c.textSecondary }]} numberOfLines={1}>
                {tile.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <AlarmSetupBanner />

        {ready && meds.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <SectionTitle>{t.todaysSchedule}</SectionTitle>
            <DoseList doses={doses} empty={t.nothingToday} />
          </>
        )}
      </Animated.ScrollView>

      <Pressable
        onPress={() => router.push({ pathname: '/medication/[id]', params: { id: 'new' } })}
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: c.primary, bottom: 24 + insets.bottom, transform: [{ scale: pressed ? 0.95 : 1 }] },
        ]}
        accessibilityLabel={t.newMedication}
        testID="add-med"
      >
        <Icon name="plus" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

/** Shown until the Android permissions needed for full-screen alarms are all granted. */
function AlarmSetupBanner() {
  const c = useTheme();
  const { t } = useI18n();
  const [missing, setMissing] = useState(0);
  const check = useCallback(() => setMissing(missingAlarmPermissions()), []);
  useFocusEffect(check);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [check]);
  if (missing === 0) return null;
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      style={({ pressed }) => [styles.banner, { backgroundColor: c.card, borderColor: c.warning, opacity: pressed ? 0.8 : 1 }]}
    >
      <Icon name="alarm-light-outline" size={26} color={c.warning} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{t.alarmSetupTitle}</Text>
        <Text style={{ color: c.textSecondary, fontSize: 13, marginTop: 2 }}>{t.alarmSetupBody(missing)}</Text>
      </View>
      <Icon name="chevron-right" size={22} color={c.textTertiary} />
    </Pressable>
  );
}

function EmptyState() {
  const c = useTheme();
  const { t } = useI18n();
  return (
    <Card style={{ marginTop: 24, padding: 32, alignItems: 'center', gap: 10 }}>
      <View style={[styles.emptyIcon, { backgroundColor: c.primarySoft }]}>
        <Icon name="pill" size={36} color={c.primary} />
      </View>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{t.noMedsYet}</Text>
      <Text style={{ color: c.textSecondary, textAlign: 'center' }}>{t.noMedsHint}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  toolbarTitle: { flex: 1, fontSize: 20, fontWeight: '700' },
  toolbarBtn: { padding: 4 },
  hero: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, gap: 6 },
  heroTitle: { fontSize: 34, fontWeight: '700', textAlign: 'center' },
  heroSub: { fontSize: 15, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, borderRadius: radius.tile, padding: 16, gap: 10 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tileCount: { fontSize: 26, fontWeight: '700' },
  tileLabel: { fontSize: 14, fontWeight: '600' },
  fab: {
    position: 'absolute',
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginTop: 12,
    borderRadius: radius.tile,
    borderWidth: 1.5,
  },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
});
