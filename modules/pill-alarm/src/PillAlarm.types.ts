/** A repeating alarm slot. weekday: -1 = every day, 0 (Sunday) – 6 (Saturday). */
export type AlarmEntry = {
  id: string;
  hour: number;
  minute: number;
  weekday: number;
  title: string;
  body: string;
};

export type AlarmLabels = {
  channelName: string;
  taken: string;
  snooze: string;
};

/** What a ringing alarm carries when it opens the app. */
export type AlarmPayload = {
  alarmId: string;
  /** "HH:MM" */
  time: string;
  /** "YYYY-MM-DD" */
  date: string;
  title: string;
  body: string;
  notificationId: number;
  firedAt: number;
};

/** A button pressed on the alarm notification while the app was closed. */
export type AlarmAction = {
  type: 'taken';
  time: string;
  date: string;
  at: number;
};

export type PillAlarmEvents = {
  /** An alarm opened the app (or brought it forward). Call takeLaunchAlarm() to read it. */
  onAlarm: (payload: AlarmPayload) => void;
  /** New notification actions are waiting. Call takeActions() to read them. */
  onActions: () => void;
};
