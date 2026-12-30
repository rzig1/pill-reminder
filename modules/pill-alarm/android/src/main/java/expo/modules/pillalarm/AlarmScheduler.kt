package expo.modules.pillalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import java.util.Calendar

/** Schedules alarm slots with AlarmManager so they fire on time, even in Doze. */
object AlarmScheduler {
  const val EXTRA_ID = "pillAlarmId"
  const val EXTRA_ONESHOT = "pillAlarmOneShot"
  const val EXTRA_TRIGGER_AT = "pillAlarmTriggerAt"

  /** Next time this slot should ring, strictly after [from]. */
  fun nextTrigger(e: AlarmEntry, from: Long = System.currentTimeMillis()): Long {
    val cal = Calendar.getInstance().apply {
      timeInMillis = from
      set(Calendar.HOUR_OF_DAY, e.hour)
      set(Calendar.MINUTE, e.minute)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    repeat(8) {
      val dayOk = e.weekday < 0 || cal.get(Calendar.DAY_OF_WEEK) == e.weekday + 1
      if (dayOk && cal.timeInMillis > from) return cal.timeInMillis
      cal.add(Calendar.DAY_OF_YEAR, 1)
    }
    return cal.timeInMillis
  }

  fun canScheduleExact(c: Context): Boolean {
    val am = c.getSystemService(AlarmManager::class.java)
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
  }

  private fun operation(c: Context, id: String, oneShot: Boolean, triggerAt: Long?, flags: Int): PendingIntent? {
    val intent = Intent(c, AlarmReceiver::class.java)
      .setData(Uri.parse("pillalarm://${if (oneShot) "once" else "slot"}/${Uri.encode(id)}"))
      .putExtra(EXTRA_ID, id)
      .putExtra(EXTRA_ONESHOT, oneShot)
    if (triggerAt != null) intent.putExtra(EXTRA_TRIGGER_AT, triggerAt)
    return PendingIntent.getBroadcast(c, 0, intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun set(c: Context, id: String, oneShot: Boolean, at: Long) {
    val am = c.getSystemService(AlarmManager::class.java)
    val op = operation(c, id, oneShot, at, PendingIntent.FLAG_UPDATE_CURRENT)!!
    if (canScheduleExact(c)) {
      // setAlarmClock is never deferred by battery optimisation and shows the alarm icon in the status bar.
      val show = AlarmNotifier.launchIntent(c, null, 0)
      am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), op)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op)
    }
  }

  private fun cancel(c: Context, id: String, oneShot: Boolean) {
    val op = operation(c, id, oneShot, null, PendingIntent.FLAG_NO_CREATE) ?: return
    c.getSystemService(AlarmManager::class.java).cancel(op)
    op.cancel()
  }

  fun scheduleEntry(c: Context, e: AlarmEntry) = set(c, e.id, false, nextTrigger(e))

  /** Replaces every repeating slot with [entries]. One-off snoozes are kept. */
  fun replaceAll(c: Context, entries: List<AlarmEntry>) {
    AlarmStore.entries(c).forEach { cancel(c, it.id, false) }
    AlarmStore.setEntries(c, entries)
    entries.forEach { scheduleEntry(c, it) }
  }

  fun addOneShot(c: Context, shot: OneShot) {
    AlarmStore.setOneShots(c, AlarmStore.oneShots(c).filter { it.entry.id != shot.entry.id } + shot)
    set(c, shot.entry.id, true, shot.at)
  }

  fun removeOneShot(c: Context, id: String) {
    AlarmStore.setOneShots(c, AlarmStore.oneShots(c).filter { it.entry.id != id })
    cancel(c, id, true)
  }

  /** After boot, an update or a clock change: schedule everything again. */
  fun rescheduleAll(c: Context) {
    AlarmStore.entries(c).forEach { scheduleEntry(c, it) }
    val now = System.currentTimeMillis()
    val (future, past) = AlarmStore.oneShots(c).partition { it.at > now - 60_000 }
    AlarmStore.setOneShots(c, future)
    future.forEach { set(c, it.entry.id, true, maxOf(it.at, now + 1_000)) }
    past.forEach { cancel(c, it.entry.id, true) }
  }
}
