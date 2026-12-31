# Pill Reminder / Rappel Médicaments

A medication reminder app in React Native (Expo SDK 58, Expo Router, TypeScript), styled after Samsung One UI. Available in English and French.

## Features

- **Home**: big One UI–style header that collapses on scroll, today's date, doses left, and four tiles (Today, All medications, Completed, Missed)
- **Today's schedule**: tap the round check to mark a dose taken. Tap the row to skip, undo or edit it.
- **Add / edit medication**: name, dosage, form (pill, capsule, liquid, injection, drops, inhaler), quantity per dose, several reminder times, weekdays, colour, stock count (warns when low) and notes
- **Full-screen alarms (Android)**: at each reminder time the phone wakes and rings with the alarm sound over the lock screen, like the clock app. Big **Taken** button, **Snooze 10 min**, and **Skip**. Medications due at the same time ring together. The alarm also opens full screen while you're using the phone (with "Display over other apps" allowed). Pick any of the phone's alarm tones in Settings → Alarm sound. The notification also has Taken/Snooze buttons. Alarms survive reboots and clock changes (native module in `modules/pill-alarm`).
- **Notifications (iOS / Expo Go)**: a repeating local reminder for each time and weekday, with **Taken** and **Snooze 10 min** buttons.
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

## Install on Android

Download the APK from [Releases](https://github.com/rzig1/pill-reminder/releases/latest), open it on your phone and allow "Install unknown apps" for your browser or file manager when asked.

Every release is signed with the same private key. To check a download, compare its SHA-256 with the one in the release notes, or run `apksigner verify --print-certs app.apk`. The certificate SHA-256 must be:

```
a151b8434a392e175916ceeb1c44854c287dc7e638b4ce77154ab71bb9d5e591
```

## Build a signed release APK

The signing key is **not** in this repo. `plugins/withReleaseSigning.js` reads it from `~/.gradle/gradle.properties`:

```properties
PILL_REMINDER_STORE_FILE=/home/you/.android-keys/pill-reminder.jks
PILL_REMINDER_KEY_ALIAS=pill-reminder
PILL_REMINDER_STORE_PASSWORD=...
PILL_REMINDER_KEY_PASSWORD=...
```

```bash
npm install                                   # also applies patches/ (patch-package)
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease       # → android/app/build/outputs/apk/release/app-release.apk
```

A release build fails if the key isn't configured, so an APK can't accidentally ship signed with the public debug key. Bump `expo.version` and `expo.android.versionCode` in `app.json` for each new release.
