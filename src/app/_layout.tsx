import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useColorScheme } from 'react-native';

import { I18nProvider, useI18n } from '@/i18n/I18nProvider';
import { dateKey } from '@/lib/dates';
import {
  ACTION_SNOOZE,
  ACTION_TAKEN,
  configureNotifications,
  requestPermission,
  snoozeDose,
  syncNotifications,
  type DoseNotificationData,
} from '@/lib/notifications';
import { StoreProvider, useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Keeps scheduled reminders in step with the medication list and language. */
function NotificationSync() {
  const { meds, ready, getMed, setDoseStatus } = useStore();
  const { t, ready: i18nReady } = useI18n();

  // Only fields that change what a reminder says or when it fires (not stock).
  const scheduleKey = JSON.stringify(
    meds.map((m) => [m.id, m.name, m.dosage, m.form, m.quantity, m.times, m.days, m.notes, m.color]),
  );
  const askedRef = useRef(false);

  const resync = useEffectEvent(async () => {
    try {
      await configureNotifications(t);
      if (!askedRef.current) {
        askedRef.current = true;
        await requestPermission();
      }
      await syncNotifications(meds, t);
    } catch (e) {
      console.warn('Could not schedule reminders', e);
    }
  });

  useEffect(() => {
    if (ready && i18nReady) resync();
  }, [scheduleKey, t, ready, i18nReady]);

  // Handle the "Taken" / "Snooze" buttons on a reminder.
  const handleResponse = useEffectEvent((response: Notifications.NotificationResponse) => {
    Notifications.clearLastNotificationResponse();
    const data = response.notification.request.content.data as Partial<DoseNotificationData> | undefined;
    if (!data?.medId || !data.time) return;
    const med = getMed(data.medId);
    if (!med) return;
    if (response.actionIdentifier === ACTION_TAKEN) {
      setDoseStatus(med.id, dateKey(new Date(response.notification.date)), data.time, 'taken');
    } else if (response.actionIdentifier === ACTION_SNOOZE) {
      snoozeDose(med, data.time, t).catch(() => {});
    }
    Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => {});
  });

  useEffect(() => {
    if (!ready) return;
    const last = Notifications.getLastNotificationResponse();
    if (last) handleResponse(last);
    const sub = Notifications.addNotificationResponseReceivedListener(handleResponse);
    return () => sub.remove();
  }, [ready]);

  return null;
}

function RootStack() {
  const c = useTheme();
  const { t } = useI18n();
  const scheme = useColorScheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <NotificationSync />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.background },
          headerShadowVisible: false,
          headerTintColor: c.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false, title: t.appName }} />
        <Stack.Screen name="list/[filter]" options={{ title: '' }} />
        <Stack.Screen name="settings" options={{ title: t.settings }} />
        <Stack.Screen name="medication/[id]" options={{ presentation: 'modal', title: '' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <I18nProvider>
      <StoreProvider>
        <RootStack />
      </StoreProvider>
    </I18nProvider>
  );
}
