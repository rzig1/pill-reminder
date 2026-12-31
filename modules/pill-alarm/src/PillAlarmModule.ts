import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { AlarmAction, AlarmEntry, AlarmLabels, AlarmPayload, PillAlarmEvents } from './PillAlarm.types';

declare class PillAlarmModule extends NativeModule<PillAlarmEvents> {
  setAlarms(entries: AlarmEntry[], labels: AlarmLabels): Promise<void>;
  ringIn(entry: AlarmEntry, seconds: number): Promise<void>;
  stopRinging(notificationId: number): void;
  takeLaunchAlarm(): AlarmPayload | null;
  closeAlarmScreen(): void;
  takeActions(): AlarmAction[];
  canUseFullScreen(): boolean;
  canScheduleExact(): boolean;
  canDrawOverlays(): boolean;
  openOverlaySettings(): void;
  soundTitle(): string | null;
  /** Opens the alarm sound list; resolves with the new sound name, or null if cancelled. */
  pickSound(title: string): Promise<string | null>;
  openFullScreenSettings(): void;
  openExactAlarmSettings(): void;
}

/** Android only, and only in builds that include the module (not Expo Go). Null elsewhere. */
export default requireOptionalNativeModule<PillAlarmModule>('PillAlarm');
