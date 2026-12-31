package expo.modules.pillalarm

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Posts the ringing alarm: a full-screen intent over the lock screen, looping alarm sound and vibration. */
object AlarmNotifier {
  private const val CHANNEL_PREFIX = "pill-alarm-"
  private const val DEFAULT_CHANNEL_ID = "pill-alarm-v1"
  /** Silent, no heads-up: used while the app shows the alarm itself and plays the sound. */
  private const val QUIET_CHANNEL_ID = "pill-alarm-quiet-v1"
  const val EXTRA_PAYLOAD = "pillAlarm"
  /** Ring for at most this long if nobody reacts, like a phone alarm. */
  private const val RING_TIMEOUT_MS = 10 * 60_000L

  fun notificationId(alarmId: String) = alarmId.hashCode() and 0x7fffffff

  fun defaultSound(): Uri? =
    RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)

  /** The sound the user picked in the app, or the phone's default alarm sound. */
  fun alarmSound(c: Context): Uri? = AlarmStore.soundUri(c)?.let(Uri::parse) ?: defaultSound()

  fun soundTitle(c: Context): String? = try {
    RingtoneManager.getRingtone(c, alarmSound(c))?.getTitle(c)
  } catch (e: Exception) {
    null
  }

  /** A channel's sound can't change once created, so each picked sound gets its own channel. */
  fun channelId(c: Context): String =
    AlarmStore.soundUri(c)?.let { "${CHANNEL_PREFIX}s${it.hashCode() and 0x7fffffff}" } ?: DEFAULT_CHANNEL_ID

  private fun ensureQuietChannel(c: Context, name: String) {
    val nm = c.getSystemService(NotificationManager::class.java)
    val existing = nm.getNotificationChannel(QUIET_CHANNEL_ID)
    if (existing != null) {
      if (existing.name != name) existing.name = name.also { nm.createNotificationChannel(existing) }
      return
    }
    val channel = NotificationChannel(QUIET_CHANNEL_ID, name, NotificationManager.IMPORTANCE_LOW).apply {
      setSound(null, null)
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setShowBadge(false)
    }
    nm.createNotificationChannel(channel)
  }

  fun ensureChannel(c: Context) {
    val nm = c.getSystemService(NotificationManager::class.java)
    val name = AlarmStore.labels(c).channelName
    ensureQuietChannel(c, name)
    val channelId = channelId(c)
    // Remove channels left over from previously picked sounds.
    nm.notificationChannels
      .filter { it.id.startsWith(CHANNEL_PREFIX) && it.id != channelId && it.id != QUIET_CHANNEL_ID }
      .forEach { nm.deleteNotificationChannel(it.id) }
    val existing = nm.getNotificationChannel(channelId)
    if (existing != null) {
      // Only the name can change after creation; sound and importance are fixed.
      if (existing.name != name) existing.name = name.also { nm.createNotificationChannel(existing) }
      return
    }
    val channel = NotificationChannel(channelId, name, NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(
        alarmSound(c),
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 800, 600, 800, 600)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setShowBadge(false)
    }
    nm.createNotificationChannel(channel)
  }

  fun payload(entry: AlarmEntry, triggerAt: Long): Bundle = Bundle().apply {
    putString("alarmId", entry.id)
    putString("time", entry.time)
    putString("date", SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(triggerAt)))
    putString("title", entry.title)
    putString("body", entry.body)
    putInt("notificationId", notificationId(entry.id))
    putDouble("firedAt", System.currentTimeMillis().toDouble())
  }

  private fun launchIntentRaw(c: Context, payload: Bundle?, requestCode: Int = 0): Intent {
    val intent = (c.packageManager.getLaunchIntentForPackage(c.packageName) ?: Intent())
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    if (payload != null) {
      intent.putExtra(EXTRA_PAYLOAD, payload)
      intent.data = Uri.parse("pillalarm://ring/${payload.getInt("notificationId", requestCode)}")
    }
    return intent
  }

  /** Opens the app's main activity, carrying the alarm payload when there is one. */
  fun launchIntent(c: Context, payload: Bundle?, requestCode: Int): PendingIntent {
    val intent = launchIntentRaw(c, payload, requestCode)
    return PendingIntent.getActivity(
      c, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun actionIntent(c: Context, action: String, payload: Bundle, id: Int): PendingIntent {
    val intent = Intent(c, ActionReceiver::class.java)
      .setAction(action)
      .setData(Uri.parse("pillalarm://action/$action/$id"))
      .putExtra(EXTRA_PAYLOAD, payload)
    return PendingIntent.getBroadcast(c, id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  /** True when the phone is awake and unlocked: Android would only show a banner, not the full-screen alarm. */
  private fun inUse(c: Context): Boolean =
    c.getSystemService(PowerManager::class.java).isInteractive &&
      !c.getSystemService(KeyguardManager::class.java).isKeyguardLocked

  fun ring(c: Context, entry: AlarmEntry, triggerAt: Long) {
    ensureChannel(c)
    val id = notificationId(entry.id)
    val payload = payload(entry, triggerAt)
    val labels = AlarmStore.labels(c)
    val fullScreen = launchIntent(c, payload, id)
    val nm = c.getSystemService(NotificationManager::class.java)
    // An update to a notification still showing would not open the full-screen alarm again.
    nm.cancel(id)

    // Android only opens a full-screen intent by itself when the phone is locked or the screen is off.
    // With "Display over other apps" allowed, open the alarm directly so it is full screen while in use too,
    // and ring from the app so no heads-up banner covers it.
    if (inUse(c) && canDrawOverlays(c)) {
      val quiet = builder(c, QUIET_CHANNEL_ID, entry, labels, payload, id, fullScreen)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setSilent(true)
        .build()
      try {
        nm.notify(id, quiet)
        c.startActivity(launchIntentRaw(c, payload))
        AlarmSound.start(c, alarmSound(c), defaultSound(), RING_TIMEOUT_MS)
        return
      } catch (e: Exception) {
        nm.cancel(id)
        AlarmSound.stop()
        // Fall back to the full-screen notification.
      }
    }

    val notification = builder(c, channelId(c), entry, labels, payload, id, fullScreen)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setFullScreenIntent(fullScreen, true)
      .build()
    // Repeat the alarm sound until the user reacts, like a real alarm clock.
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    nm.notify(id, notification)
  }

  private fun builder(
    c: Context,
    channel: String,
    entry: AlarmEntry,
    labels: AlarmLabels,
    payload: Bundle,
    id: Int,
    open: PendingIntent,
  ) = NotificationCompat.Builder(c, channel)
    .setSmallIcon(R.drawable.pill_alarm_icon)
    .setColor(0xFF3E7BFA.toInt())
    .setContentTitle(entry.title)
    .setContentText(entry.body)
    .setStyle(NotificationCompat.BigTextStyle().bigText(entry.body))
    .setCategory(NotificationCompat.CATEGORY_ALARM)
    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
    .setContentIntent(open)
    .setOngoing(true)
    .setAutoCancel(false)
    .setTimeoutAfter(RING_TIMEOUT_MS)
    .addAction(0, labels.taken, actionIntent(c, ActionReceiver.ACTION_TAKEN, payload, id))
    .addAction(0, labels.snooze, actionIntent(c, ActionReceiver.ACTION_SNOOZE, payload, id))

  fun stop(c: Context, notificationId: Int) {
    AlarmSound.stop()
    c.getSystemService(NotificationManager::class.java).cancel(notificationId)
  }

  fun canDrawOverlays(c: Context): Boolean = Settings.canDrawOverlays(c)

  fun canUseFullScreen(c: Context): Boolean =
    Build.VERSION.SDK_INT < 34 || c.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
}
