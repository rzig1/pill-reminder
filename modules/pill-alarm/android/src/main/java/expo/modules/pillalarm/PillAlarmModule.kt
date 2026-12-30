package expo.modules.pillalarm

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class PillAlarmModule : Module() {
  companion object {
    private var instance = WeakReference<PillAlarmModule>(null)

    fun notifyAlarm(payload: Bundle) {
      instance.get()?.sendEvent("onAlarm", bundleToMap(payload))
    }

    fun notifyEvents() {
      instance.get()?.sendEvent("onActions", emptyMap<String, Any>())
    }

    private fun bundleToMap(b: Bundle): Map<String, Any?> =
      b.keySet().associateWith { @Suppress("DEPRECATION") b.get(it) }
  }

  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context unavailable" }

  override fun definition() = ModuleDefinition {
    Name("PillAlarm")

    Events("onAlarm", "onActions")

    OnCreate { instance = WeakReference(this@PillAlarmModule) }

    /** Replaces all repeating alarm slots. */
    AsyncFunction("setAlarms") { entries: List<Map<String, Any?>>, labels: Map<String, String> ->
      AlarmStore.setLabels(
        context,
        AlarmLabels(labels["channelName"] ?: "Medication alarms", labels["taken"] ?: "Taken", labels["snooze"] ?: "Snooze"),
      )
      AlarmNotifier.ensureChannel(context)
      AlarmScheduler.replaceAll(context, entries.map(AlarmEntry::fromMap))
    }

    /** Rings once after [seconds] — used for snooze from the alarm screen and for the test button. */
    AsyncFunction("ringIn") { entry: Map<String, Any?>, seconds: Double ->
      AlarmScheduler.addOneShot(context, OneShot(AlarmEntry.fromMap(entry), System.currentTimeMillis() + (seconds * 1000).toLong()))
    }

    /** Stops the sound and removes the ringing notification. */
    Function("stopRinging") { notificationId: Int ->
      AlarmNotifier.stop(context, notificationId)
    }

    /** Alarm payload the app was opened for, if any. Read once. */
    Function("takeLaunchAlarm") {
      val p = AlarmActivityListener.pending
      AlarmActivityListener.pending = null
      p?.let(::bundleToMap)
    }

    /** Called when the alarm screen closes: hide from the lock screen again and return to it if locked. */
    Function("closeAlarmScreen") {
      val activity = AlarmActivityListener.currentActivity() ?: appContext.currentActivity
      if (activity != null) {
        AlarmActivityListener.showOverLockScreen(activity, false)
        val km = context.getSystemService(KeyguardManager::class.java)
        if (km.isKeyguardLocked) activity.runOnUiThread { activity.moveTaskToBack(true) }
      }
      null
    }

    /** Notification actions recorded while the app was closed. */
    Function("takeActions") {
      AlarmStore.drainEvents(context).map { o -> o.keys().asSequence().associateWith { o.get(it) } }
    }

    Function("canUseFullScreen") { AlarmNotifier.canUseFullScreen(context) }

    Function("canScheduleExact") { AlarmScheduler.canScheduleExact(context) }

    Function("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= 34) {
        open(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}")))
      } else {
        openNotificationSettings()
      }
    }

    Function("openExactAlarmSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        open(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")))
      }
    }
  }

  private fun openNotificationSettings() {
    open(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName))
  }

  private fun open(intent: Intent) {
    try {
      context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
      openNotificationSettings()
    }
  }
}
