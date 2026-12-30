package expo.modules.pillalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Bundle
import org.json.JSONObject

/** Fires when an alarm slot is due: rings, then books the slot's next occurrence. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, intent: Intent) {
    val id = intent.getStringExtra(AlarmScheduler.EXTRA_ID) ?: return
    val oneShot = intent.getBooleanExtra(AlarmScheduler.EXTRA_ONESHOT, false)
    val triggerAt = intent.getLongExtra(AlarmScheduler.EXTRA_TRIGGER_AT, System.currentTimeMillis())

    if (oneShot) {
      val shot = AlarmStore.oneShots(c).find { it.entry.id == id } ?: return
      AlarmScheduler.removeOneShot(c, id)
      AlarmNotifier.ring(c, shot.entry, triggerAt)
    } else {
      val entry = AlarmStore.entries(c).find { it.id == id } ?: return
      AlarmScheduler.scheduleEntry(c, entry)
      // A slot delivered very late (device off, clock changed) is not worth ringing for.
      if (System.currentTimeMillis() - triggerAt < 2 * 60 * 60_000L) AlarmNotifier.ring(c, entry, triggerAt)
    }
  }
}

/** "Taken" and "Snooze" buttons on the alarm notification. Works without opening the app. */
class ActionReceiver : BroadcastReceiver() {
  companion object {
    const val ACTION_TAKEN = "expo.modules.pillalarm.TAKEN"
    const val ACTION_SNOOZE = "expo.modules.pillalarm.SNOOZE"
    const val SNOOZE_MINUTES = 10
  }

  override fun onReceive(c: Context, intent: Intent) {
    @Suppress("DEPRECATION")
    val payload = intent.getBundleExtra(AlarmNotifier.EXTRA_PAYLOAD) ?: return
    AlarmNotifier.stop(c, payload.getInt("notificationId"))
    when (intent.action) {
      ACTION_TAKEN -> {
        val event = JSONObject()
          .put("type", "taken")
          .put("time", payload.getString("time"))
          .put("date", payload.getString("date"))
          .put("at", System.currentTimeMillis())
        AlarmStore.pushEvent(c, event)
        PillAlarmModule.notifyEvents()
      }
      ACTION_SNOOZE -> snooze(c, payload, SNOOZE_MINUTES)
    }
  }
}

fun snooze(c: Context, payload: Bundle, minutes: Int) {
  val time = payload.getString("time") ?: "00:00"
  val (h, m) = time.split(":").map { it.toInt() }
  val entry = AlarmEntry(
    "snooze-${payload.getString("date")}-$time",
    h, m, -1,
    payload.getString("title") ?: "",
    payload.getString("body") ?: "",
  )
  AlarmScheduler.addOneShot(c, OneShot(entry, System.currentTimeMillis() + minutes * 60_000L))
}

/** Alarms are lost on reboot and must follow clock changes. */
class RescheduleReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, intent: Intent) {
    AlarmScheduler.rescheduleAll(c)
  }
}
