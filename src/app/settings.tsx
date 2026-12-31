import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, ToastAndroid, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, Divider, Icon, SectionTitle, type IconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { languageNames, type Language } from '@/i18n/translations';
import { alarmsAvailable, PillAlarm, testAlarm } from '@/lib/alarms';
import {
  getExactAlarmGranted,
  getPermissionStatus,
  requestExactAlarm,
  requestPermission,
  sendTestNotification,
} from '@/lib/notifications';
import { useTheme } from '@/lib/theme';

export default function Settings() {
  const c = useTheme();
  const { t, language, setLanguage } = useI18n();
  const insets = useSafeAreaInsets();
  const [notifGranted, setNotifGranted] = useState<boolean | null>(null);
  const [exactGranted, setExactGranted] = useState<boolean | null>(null);
  const [fullScreenGranted, setFullScreenGranted] = useState<boolean | null>(null);
  const [overlayGranted, setOverlayGranted] = useState<boolean | null>(null);
  const [soundTitle, setSoundTitle] = useState<string | null>(null);

  const refresh = useCallback(() => {
    getPermissionStatus().then((s) => setNotifGranted(s.granted));
    if (alarmsAvailable && PillAlarm) {
      setExactGranted(PillAlarm.canScheduleExact());
      setFullScreenGranted(PillAlarm.canUseFullScreen());
      setOverlayGranted(PillAlarm.canDrawOverlays());
      setSoundTitle(PillAlarm.soundTitle());
    } else {
      getExactAlarmGranted().then(setExactGranted);
    }
  }, []);
  useFocusEffect(refresh);

  // Coming back from the system settings screens.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const onNotifications = async () => {
    if (notifGranted) return;
    const ok = await requestPermission();
    if (!ok) {
      Alert.alert(t.permissionDeniedTitle, t.permissionDeniedBody, [
        { text: t.cancel, style: 'cancel' },
        { text: t.openSettings, onPress: () => Linking.openSettings() },
      ]);
    }
    refresh();
  };

  const onPickSound = async () => {
    const picked = await PillAlarm?.pickSound(t.alarmSound.replace(/’/g, "'"));
    if (picked) setSoundTitle(picked);
  };

  const onTest = async () => {
    const ok = await requestPermission();
    if (!ok) return onNotifications();
    if (alarmsAvailable) {
      await testAlarm(t);
      ToastAndroid.show(t.testAlarmSent, ToastAndroid.LONG);
    } else {
      await sendTestNotification(t);
      Alert.alert(t.testNotification, t.testSent);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 40 + insets.bottom }}>
      <SectionTitle>{t.language}</SectionTitle>
      <Card>
        {(Object.keys(languageNames) as Language[]).map((lang, i) => (
          <View key={lang}>
            {i > 0 && <Divider />}
            <Pressable
              testID={`lang-${lang}`}
              onPress={() => setLanguage(lang)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.overlay }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: language === lang }}
            >
              <View style={[styles.iconWrap, { backgroundColor: c.primarySoft }]}>
                <Text style={{ fontWeight: '800', color: c.primary }}>{lang.toUpperCase()}</Text>
              </View>
              <Text style={[styles.label, { color: c.text }]}>{languageNames[lang]}</Text>
              <View style={[styles.radio, { borderColor: language === lang ? c.primary : c.textTertiary }]}>
                {language === lang && <View style={[styles.radioDot, { backgroundColor: c.primary }]} />}
              </View>
            </Pressable>
          </View>
        ))}
      </Card>

      <SectionTitle>{t.notifications}</SectionTitle>
      <Card>
        <Row
          icon="bell-ring-outline"
          label={t.notifications}
          sub={notifGranted === null ? '' : notifGranted ? t.notificationsOn : t.notificationsOff}
          subColor={notifGranted === false ? c.danger : undefined}
          onPress={onNotifications}
        />
        {Platform.OS === 'android' && exactGranted !== null && (
          <>
            <Divider />
            <Row
              icon="alarm"
              label={t.exactAlarms}
              sub={exactGranted ? t.notificationsOn : t.exactAlarmsHint}
              subColor={exactGranted ? undefined : c.warning}
              onPress={async () => {
                if (PillAlarm) PillAlarm.openExactAlarmSettings();
                else await requestExactAlarm();
                refresh();
              }}
            />
          </>
        )}
        {alarmsAvailable && fullScreenGranted !== null && (
          <>
            <Divider />
            <Row
              icon="cellphone-lock"
              label={t.fullScreenAlarms}
              sub={fullScreenGranted ? t.fullScreenOn : t.fullScreenOff}
              subColor={fullScreenGranted ? undefined : c.warning}
              onPress={() => PillAlarm?.openFullScreenSettings()}
              testID="full-screen-settings"
            />
          </>
        )}
        {alarmsAvailable && overlayGranted !== null && (
          <>
            <Divider />
            <Row
              icon="layers-outline"
              label={t.overlayAlarms}
              sub={overlayGranted ? t.overlayOn : t.overlayOff}
              subColor={overlayGranted ? undefined : c.warning}
              onPress={() => PillAlarm?.openOverlaySettings()}
            />
          </>
        )}
        {alarmsAvailable && (
          <>
            <Divider />
            <Row
              icon="music-note-outline"
              label={t.alarmSound}
              sub={soundTitle ?? t.alarmSoundDefault}
              onPress={onPickSound}
              testID="alarm-sound"
            />
          </>
        )}
        <Divider />
        <Row icon="send" label={t.testNotification} onPress={onTest} testID="test-notification" />
      </Card>

      <SectionTitle>{t.about}</SectionTitle>
      <Card style={{ padding: 16 }}>
        <Text style={{ color: c.textSecondary, lineHeight: 20 }}>{t.aboutBody}</Text>
      </Card>
    </ScrollView>
  );
}

function Row({
  icon,
  label,
  sub,
  subColor,
  onPress,
  testID,
}: {
  testID?: string;
  icon: IconName;
  label: string;
  sub?: string;
  subColor?: string;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.overlay }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: c.primarySoft }]}>
        <Icon name={icon} size={20} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: c.text }]}>{label}</Text>
        {!!sub && <Text style={{ color: subColor ?? c.textSecondary, fontSize: 13, marginTop: 2 }}>{sub}</Text>}
      </View>
      <Icon name="chevron-right" size={22} color={c.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '500', flex: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 11, height: 11, borderRadius: 6 },
});
