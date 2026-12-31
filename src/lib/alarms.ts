import { Platform } from 'react-native';

import PillAlarm, { type AlarmEntry, type AlarmPayload } from '../../modules/pill-alarm';
import type { Strings } from '@/i18n/translations';
import { dosesForDay, parseTime } from './dates';
import { ALL_DAYS, type Dose, type DoseLog, type Medication } from './types';

export { PillAlarm };
export type { AlarmPayload };

/** Full-screen alarms need the native module: Android builds only (not iOS, not Expo Go). */
export const alarmsAvailable = Platform.OS === 'android' && PillAlarm != null;

/** Number of Android permissions still blocking full-screen alarms (0 when all set, or not applicable). */
export function missingAlarmPermissions(): number {
  if (!alarmsAvailable || !PillAlarm) return 0;
  return [PillAlarm.canUseFullScreen(), PillAlarm.canDrawOverlays(), PillAlarm.canScheduleExact()].filter((ok) => !ok)
    .length;
}

export const ALARM_SNOOZE_SECONDS = 10 * 60;

function alarmText(meds: Medication[], t: Strings) {
  return {
    title: meds.length === 1 ? t.alarmTitleOne(meds[0].name) : t.alarmTitle,
    body: meds.map((m) => t.alarmBodyLine(m.name, m.quantity, m.dosage)).join(' · '),
  };
}

/**
 * One alarm per reminder time, so medications taken together ring once.
 * A time whose medications are the same every day becomes a single daily alarm; otherwise one per weekday.
 */
export function buildAlarmEntries(meds: Medication[], t: Strings): AlarmEntry[] {
  const times = [...new Set(meds.flatMap((m) => m.times))].sort();
  const entries: AlarmEntry[] = [];
  for (const time of times) {
    const { hour, minute } = parseTime(time);
    const byDay = ALL_DAYS.map((d) =>
      meds.filter((m) => m.times.includes(time) && m.days.includes(d)).sort((a, b) => a.name.localeCompare(b.name)),
    );
    const sig = byDay.map((list) => list.map((m) => m.id).join(','));
    if (sig.every((s) => s === sig[0]) && byDay[0].length > 0) {
      entries.push({ id: `${time}-daily`, hour, minute, weekday: -1, ...alarmText(byDay[0], t) });
      continue;
    }
    byDay.forEach((list, weekday) => {
      if (list.length > 0) entries.push({ id: `${time}-${weekday}`, hour, minute, weekday, ...alarmText(list, t) });
    });
  }
  return entries;
}

export async function syncAlarms(meds: Medication[], t: Strings) {
  if (!PillAlarm) return;
  await PillAlarm.setAlarms(buildAlarmEntries(meds, t), {
    channelName: t.alarmChannelName,
    taken: t.alarmTaken,
    snooze: t.alarmSnooze,
  });
}

/** "YYYY-MM-DD" → local Date at noon (safe across DST). */
export function dateFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** Doses an alarm is ringing for. */
export function dosesForAlarm(meds: Medication[], logs: Record<string, DoseLog>, date: string, time: string): Dose[] {
  return dosesForDay(meds, logs, dateFromKey(date)).filter((d) => d.time === time);
}

export async function snoozeAlarm(p: Pick<AlarmPayload, 'date' | 'time' | 'title' | 'body'>) {
  if (!PillAlarm) return;
  const { hour, minute } = parseTime(p.time);
  await PillAlarm.ringIn(
    { id: `snooze-${p.date}-${p.time}`, hour, minute, weekday: -1, title: p.title, body: p.body },
    ALARM_SNOOZE_SECONDS,
  );
}

export async function testAlarm(t: Strings, seconds = 10) {
  if (!PillAlarm) return;
  const now = new Date(Date.now() + seconds * 1000);
  await PillAlarm.ringIn(
    {
      id: 'test',
      hour: now.getHours(),
      minute: now.getMinutes(),
      weekday: -1,
      title: t.alarmTitleOne('Paracetamol'),
      body: t.alarmBodyLine('Paracetamol', 1, '500 mg'),
    },
    seconds,
  );
}
