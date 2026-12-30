import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Strings } from '@/i18n/translations';
import { ALL_DAYS, type Medication } from './types';
import { parseTime } from './dates';

export const CHANNEL_ID = 'medication-reminders';
export const CATEGORY_ID = 'dose';
export const ACTION_TAKEN = 'TAKEN';
export const ACTION_SNOOZE = 'SNOOZE';

const SCHEDULED_PREFIX = 'med_';
const SNOOZE_PREFIX = 'snooze_';
const SNOOZE_MINUTES = 10;

/** Set once our channel exists. Expo Go on Android can refuse to create channels; we then use the default one. */
let channelReady = false;
const channel = () => (channelReady ? { channelId: CHANNEL_ID } : {});

export type DoseNotificationData = {
  medId: string;
  time: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Channel + action buttons. Re-run whenever the language changes so labels are translated. */
export async function configureNotifications(t: Strings) {
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: t.channelName,
        // eslint-disable-next-line import/namespace -- re-exported enum; tsc resolves it
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 400, 250, 400],
        lightColor: '#3E7BFA',
        // eslint-disable-next-line import/namespace -- re-exported enum; tsc resolves it
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        sound: 'default',
      });
      channelReady = true;
    } catch (e) {
      channelReady = false;
      console.warn('Could not create notification channel, using the default one', e);
    }
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY_ID, [
    { identifier: ACTION_TAKEN, buttonTitle: t.markTaken, options: { opensAppToForeground: true } },
    { identifier: ACTION_SNOOZE, buttonTitle: t.snooze, options: { opensAppToForeground: true } },
  ]);
}

export async function getPermissionStatus() {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  return { granted, canAskAgain };
}

export async function requestPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return res.granted;
}

export async function getExactAlarmGranted(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const res = await Notifications.getExactAlarmPermissionsAsync();
    return res.granted;
  } catch {
    return null;
  }
}

export async function requestExactAlarm() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.requestExactAlarmPermissionsAsync();
  } catch {
    // Not available on this Android version.
  }
}

function content(med: Medication, time: string, t: Strings): Notifications.NotificationContentInput {
  const data: DoseNotificationData = { medId: med.id, time };
  return {
    title: t.notifTitle(med.name),
    body: t.notifBody(med.quantity, med.dosage, t.forms[med.form], med.notes),
    data,
    sound: 'default',
    color: med.color,
    categoryIdentifier: CATEGORY_ID,
    priority: Notifications.AndroidNotificationPriority.MAX,
  };
}

/** Removes every repeating reminder scheduled through expo-notifications. */
export async function cancelScheduledReminders() {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((n) => n.identifier.startsWith(SCHEDULED_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/**
 * Cancels every repeating medication reminder and schedules them again from the current list.
 * Snoozed reminders are left untouched.
 */
export async function syncNotifications(meds: Medication[], t: Strings) {
  await cancelScheduledReminders();

  const jobs: Promise<string>[] = [];
  for (const med of meds) {
    const everyDay = ALL_DAYS.every((d) => med.days.includes(d));
    for (const time of med.times) {
      const { hour, minute } = parseTime(time);
      if (everyDay) {
        jobs.push(
          Notifications.scheduleNotificationAsync({
            identifier: `${SCHEDULED_PREFIX}${med.id}_${time}_daily`,
            content: content(med, time, t),
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute,
              ...channel(),
              delivery: 'alarmClock',
            },
          }),
        );
      } else {
        for (const day of med.days) {
          jobs.push(
            Notifications.scheduleNotificationAsync({
              identifier: `${SCHEDULED_PREFIX}${med.id}_${time}_${day}`,
              content: content(med, time, t),
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday: day + 1, // expo: 1 = Sunday
                hour,
                minute,
                ...channel(),
                delivery: 'alarmClock',
              },
            }),
          );
        }
      }
    }
  }
  await Promise.all(jobs);
}

export async function snoozeDose(med: Medication, time: string, t: Strings) {
  await Notifications.scheduleNotificationAsync({
    identifier: `${SNOOZE_PREFIX}${med.id}_${time}_${Date.now()}`,
    content: content(med, time, t),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: SNOOZE_MINUTES * 60,
      ...channel(),
    },
  });
}

export async function sendTestNotification(t: Strings) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: t.notifTitle('Paracetamol'),
      body: t.notifBody(1, '500 mg', t.forms.pill, ''),
      sound: 'default',
      categoryIdentifier: CATEGORY_ID,
      data: { test: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      ...channel(),
    },
  });
}
