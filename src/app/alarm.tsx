import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formIcons, Icon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { dosesForAlarm, PillAlarm, snoozeAlarm, type AlarmPayload } from '@/lib/alarms';
import { formatLongDate, formatTime, timeKey } from '@/lib/dates';
import { useStore } from '@/lib/store';

/** Close by itself after ringing this long, like a phone alarm. */
const AUTO_CLOSE_MS = 10 * 60_000;

const ACCENT = '#3E7BFA';

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Two rings spreading out of the main button, like an incoming call or alarm. */
function Pulse({ size, delay }: { size: number; delay: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulse,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
        },
      ]}
    />
  );
}

export default function AlarmScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale, language } = useI18n();
  const { meds, logs, setDoseStatus } = useStore();
  const p = useLocalSearchParams<Record<keyof AlarmPayload, string>>();
  const now = useClock();
  const notificationId = Number(p.notificationId);

  // Small phones and large system text: shrink the clock and button so the medications stay visible.
  const { height, fontScale } = useWindowDimensions();
  const compact = height < 720 || fontScale > 1.15;
  const clockSize = compact ? 64 : 88;
  const btn = compact ? 88 : 112;

  // Fix the list when the alarm opens, so doses don't vanish from the screen as they're marked.
  const [doses] = useState(() => dosesForAlarm(meds, logs, p.date, p.time).filter((d) => !d.log));
  const late = useMemo(() => timeKey(now) !== p.time, [now, p.time]);

  const close = () => {
    PillAlarm?.stopRinging(notificationId);
    PillAlarm?.closeAlarmScreen();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const mark = (status: 'taken' | 'skipped') => {
    for (const d of doses) setDoseStatus(d.med.id, d.date, d.time, status);
    close();
  };

  const snooze = () => {
    snoozeAlarm({ date: p.date, time: p.time, title: p.title, body: p.body }).catch(() => {});
    close();
  };

  useEffect(() => {
    // Back does nothing, as on a real alarm: the person has to choose.
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    const timer = setTimeout(close, AUTO_CLOSE_MS);
    return () => {
      back.remove();
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for this alarm
  }, []);

  // 24-hour in French; 12-hour with a small AM/PM in English, like phone alarm screens.
  const h24 = now.getHours();
  const mm = String(now.getMinutes()).padStart(2, '0');
  const twelve = language === 'en';
  const clock = twelve ? `${h24 % 12 || 12}:${mm}` : `${String(h24).padStart(2, '0')}:${mm}`;
  const period = twelve ? (h24 < 12 ? 'AM' : 'PM') : null;

  return (
    <LinearGradient colors={['#173C8C', '#0B1F4B', '#050C22']} locations={[0, 0.55, 1]} style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.top, { paddingTop: insets.top + (compact ? 12 : 28) }]}>
        <View style={styles.brand}>
          <View style={styles.brandIcon}>
            <Icon name="bell-ring" size={14} color="#fff" />
          </View>
          <Text style={styles.brandText} maxFontSizeMultiplier={1.3}>
            {t.appName}
          </Text>
        </View>

        <View style={styles.clockRow} accessibilityRole="header">
          <Text
            style={[styles.clock, { fontSize: clockSize, lineHeight: clockSize * 1.1 }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1}
          >
            {clock}
          </Text>
          {period && (
            <Text style={[styles.period, { marginBottom: clockSize * 0.18 }]} maxFontSizeMultiplier={1}>
              {period}
            </Text>
          )}
        </View>
        <Text style={styles.date} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
          {formatLongDate(now, locale)}
        </Text>
        {late && (
          <View style={styles.lateChip}>
            <Icon name="clock-outline" size={14} color="rgba(255,255,255,0.8)" />
            <Text style={styles.lateText}>{t.alarmScheduledFor(formatTime(p.time, locale))}</Text>
          </View>
        )}
      </View>

      <ScrollView style={[styles.list, { marginTop: compact ? 12 : 28 }]} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {doses.length > 0 ? (
          doses.map((d) => (
            <View key={d.key} style={styles.card}>
              <View style={[styles.badge, { backgroundColor: d.med.color }]}>
                <Icon name={formIcons[d.med.form]} size={26} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.medName} numberOfLines={2}>
                  {d.med.name}
                </Text>
                <Text style={styles.medMeta}>
                  {[d.med.dosage, `${d.med.quantity} × ${t.forms[d.med.form].toLowerCase()}`].filter(Boolean).join('  ·  ')}
                </Text>
                {!!d.med.notes && <Text style={styles.medNotes}>{d.med.notes}</Text>}
              </View>
            </View>
          ))
        ) : (
          <View style={styles.card}>
            <View style={[styles.badge, { backgroundColor: ACCENT }]}>
              <Icon name="pill" size={26} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.medName}>{p.title}</Text>
              {!!p.body && <Text style={styles.medMeta}>{p.body}</Text>}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + (compact ? 12 : 24), gap: compact ? 8 : 12 }]}>
        <View style={[styles.takeWrap, { width: btn * 1.9, height: btn * 1.5 }]}>
          <Pulse size={btn} delay={0} />
          <Pulse size={btn} delay={900} />
          <Pressable
            testID="alarm-taken"
            onPress={() => mark('taken')}
            accessibilityRole="button"
            accessibilityLabel={t.alarmTakeAll(doses.length)}
            hitSlop={16}
            style={({ pressed }) => [
              styles.takeBtn,
              { width: btn, height: btn, borderRadius: btn / 2, transform: [{ scale: pressed ? 0.94 : 1 }] },
            ]}
          >
            <Icon name="check-bold" size={btn * 0.46} color="#fff" />
          </Pressable>
        </View>
        <Text style={styles.takeLabel} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
          {t.alarmTakeAll(doses.length)}
        </Text>

        <Pressable
          testID="alarm-snooze"
          onPress={snooze}
          style={({ pressed }) => [styles.snooze, pressed && { backgroundColor: 'rgba(255,255,255,0.22)' }]}
        >
          <Icon name="alarm-snooze" size={22} color="#fff" />
          <Text style={styles.snoozeText} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
            {t.alarmSnooze}
          </Text>
        </Pressable>

        {doses.length > 0 && (
          <Pressable testID="alarm-skip" onPress={() => mark('skipped')} hitSlop={12}>
            <Text style={styles.skip} maxFontSizeMultiplier={1.3}>
              {t.alarmSkip}
            </Text>
          </Pressable>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { alignItems: 'center', paddingHorizontal: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  brandIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { color: 'rgba(255,255,255,0.75)', fontSize: 14, fontWeight: '600', letterSpacing: 0.5 },
  clockRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, maxWidth: '100%' },
  period: { color: 'rgba(255,255,255,0.85)', fontSize: 26, fontWeight: '400' },
  clock: {
    color: '#fff',
    flexShrink: 1,
    fontWeight: '200',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  date: { color: 'rgba(255,255,255,0.72)', fontSize: 18, marginTop: -2 },
  lateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  lateText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 20, gap: 12, flexGrow: 1, justifyContent: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  badge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  medName: { color: '#fff', fontSize: 22, fontWeight: '700' },
  medMeta: { color: 'rgba(255,255,255,0.75)', fontSize: 15, marginTop: 3 },
  medNotes: { color: 'rgba(255,255,255,0.6)', fontSize: 14, marginTop: 6, fontStyle: 'italic' },
  bottom: { alignItems: 'center', paddingTop: 8, paddingHorizontal: 24 },
  takeWrap: { alignItems: 'center', justifyContent: 'center' },
  pulse: { position: 'absolute', backgroundColor: ACCENT },
  takeBtn: {
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.9)',
    elevation: 10,
    shadowColor: ACCENT,
    shadowOpacity: 0.6,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
  },
  takeLabel: { color: '#fff', fontSize: 18, fontWeight: '700' },
  snooze: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    alignSelf: 'stretch',
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginTop: 8,
  },
  snoozeText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  skip: { color: 'rgba(255,255,255,0.6)', fontSize: 15, fontWeight: '600', paddingVertical: 6 },
});
