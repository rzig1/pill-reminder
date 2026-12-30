package expo.modules.pillalarm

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
import androidx.core.app.NotificationCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Posts the ringing alarm: a full-screen intent over the lock screen, looping alarm sound and vibration. */
object AlarmNotifier {
  const val CHANNEL_ID = "pill-alarm-v1"
  const val EXTRA_PAYLOAD = "pillAlarm"
  /** Ring for at most this long if nobody reacts, like a phone alarm. */
  private const val RING_TIMEOUT_MS = 10 * 60_000L

  fun notificationId(alarmId: String) = alarmId.hashCode() and 0x7fffffff

  fun ensureChannel(c: Context) {
    val nm = c.getSystemService(NotificationManager::class.java)
    val name = AlarmStore.labels(c).channelName
    val existing = nm.getNotificationChannel(CHANNEL_ID)
    if (existing != null) {
      // Only the name can change after creation; sound and importance are fixed.
      if (existing.name != name) existing.name = name.also { nm.createNotificationChannel(existing) }
      return
    }
    val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
    val channel = NotificationChannel(CHANNEL_ID, name, NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(
        sound,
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

  /** Opens the app's main activity, carrying the alarm payload when there is one. */
  fun launchIntent(c: Context, payload: Bundle?, requestCode: Int): PendingIntent {
    val intent = (c.packageManager.getLaunchIntentForPackage(c.packageName) ?: Intent())
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    if (payload != null) {
      intent.putExtra(EXTRA_PAYLOAD, payload)
      intent.data = Uri.parse("pillalarm://ring/${requestCode}")
    }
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

  fun ring(c: Context, entry: AlarmEntry, triggerAt: Long) {
    ensureChannel(c)
    val id = notificationId(entry.id)
    val payload = payload(entry, triggerAt)
    val labels = AlarmStore.labels(c)
    val fullScreen = launchIntent(c, payload, id)

    val notification = NotificationCompat.Builder(c, CHANNEL_ID)
      .setSmallIcon(R.drawable.pill_alarm_icon)
      .setColor(0xFF3E7BFA.toInt())
      .setContentTitle(entry.title)
      .setContentText(entry.body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(entry.body))
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setFullScreenIntent(fullScreen, true)
      .setContentIntent(fullScreen)
      .setOngoing(true)
      .setAutoCancel(false)
      .setTimeoutAfter(RING_TIMEOUT_MS)
      .addAction(0, labels.taken, actionIntent(c, ActionReceiver.ACTION_TAKEN, payload, id))
      .addAction(0, labels.snooze, actionIntent(c, ActionReceiver.ACTION_SNOOZE, payload, id))
      .build()
    // Repeat the alarm sound until the user reacts, like a real alarm clock.
    notification.flags = notification.flags or Notification.FLAG_INSISTENT

    val nm = c.getSystemService(NotificationManager::class.java)
    // An update to a notification still showing would not open the full-screen alarm again.
    nm.cancel(id)
    nm.notify(id, notification)
  }

  fun stop(c: Context, notificationId: Int) {
    c.getSystemService(NotificationManager::class.java).cancel(notificationId)
  }

  fun canUseFullScreen(c: Context): Boolean =
    Build.VERSION.SDK_INT < 34 || c.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
}
