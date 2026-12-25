import type { Dose, DoseLog, Medication } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timeKey(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseTime(time: string): { hour: number; minute: number } {
  const [h, m] = time.split(':').map(Number);
  return { hour: h, minute: m };
}

export function timeToDate(time: string, base: Date = new Date()): Date {
  const { hour, minute } = parseTime(time);
  const d = new Date(base);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export function formatTime(time: string, locale: string): string {
  return timeToDate(time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

export function formatLongDate(d: Date, locale: string): string {
  const s = d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function logKey(medId: string, date: string, time: string) {
  return `${medId}|${date}|${time}`;
}

/** All dose occurrences for the given day, sorted by time. */
export function dosesForDay(meds: Medication[], logs: Record<string, DoseLog>, day: Date = new Date()): Dose[] {
  const date = dateKey(day);
  const weekday = day.getDay();
  const doses: Dose[] = [];
  for (const med of meds) {
    if (!med.days.includes(weekday)) continue;
    const addedToday = dateKey(new Date(med.createdAt)) === date;
    for (const time of med.times) {
      const key = logKey(med.id, date, time);
      // Doses earlier on the day the medication was added aren't "missed" — hide them unless already logged.
      if (addedToday && !logs[key] && timeToDate(time, day).getTime() < med.createdAt) continue;
      doses.push({ key, med, date, time, log: logs[key] });
    }
  }
  return doses.sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));
}

export function isPast(dose: Dose, now: Date = new Date()): boolean {
  return timeToDate(dose.time, now).getTime() < now.getTime();
}
