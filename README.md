# Pill Reminder / Rappel Médicaments

A medication reminder app in React Native (Expo SDK 58, Expo Router, TypeScript), styled after Samsung One UI. Available in English and French.

## Features

- **Home**: big One UI–style header that collapses on scroll, today's date, doses left, and four tiles (Today, All medications, Completed, Missed)
- **Today's schedule**: tap the round check to mark a dose taken. Tap the row to skip, undo or edit it.
- **Add / edit medication**: name, dosage, form (pill, capsule, liquid, injection, drops, inhaler), quantity per dose, several reminder times, weekdays, colour, stock count (warns when low) and notes
- **Notifications**: a repeating local reminder for each time and weekday, with **Taken** and **Snooze 10 min** buttons. On Android, reminders use `alarmClock` delivery so they ring on time.
- **Languages**: English and French. The app picks the device language first and you can switch in Settings. Reminder text and button labels are rescheduled in the new language.
- Data is stored on the device (AsyncStorage). Dose history is kept for 90 days.
- Light and dark mode

## Run it

```bash
npm install
npx expo start          # scan the QR code with Expo Go, or press "a" for Android
```

**Reminders in Expo Go:** Expo Go on Android rejects custom notification channels and handles notification permissions itself. The app falls back to the default channel, but for real testing, especially exact-time alarms, use a development build:

```bash
npx expo run:android    # or: npx eas-cli@latest build --profile development --platform android
```

## Project layout

```
src/app/                  screens (Expo Router)
  _layout.tsx             providers, notification sync and action handling
  index.tsx               home
  list/[filter].tsx       today / all / completed / missed
  medication/[id].tsx     add (id = "new") / edit
  settings.tsx            language, permissions, test reminder
src/components/           DoseRow, DoseList, MedRow, TimeChip, UI primitives
src/i18n/                 translations (en, fr) and the language provider
src/lib/                  store, notifications, dates, theme, types
```

Add a language by adding an object to `src/i18n/translations.ts`. TypeScript flags any missing strings.
