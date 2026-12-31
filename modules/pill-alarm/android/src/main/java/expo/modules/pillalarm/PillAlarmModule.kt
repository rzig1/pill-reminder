package expo.modules.pillalarm

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class PillAlarmModule : Module() {
  companion object {
    private const val PICK_SOUND = 0x5011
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

  private var pendingPick: Promise? = null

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

    /** Name of the current alarm sound, as the phone's sound list shows it. */
    Function("soundTitle") { AlarmNotifier.soundTitle(context) }

    /** Opens the phone's alarm sound list. Resolves with the new sound's name, or null if cancelled. */
    AsyncFunction("pickSound") { title: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      pendingPick?.resolve(null)
      pendingPick = promise
      val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, title)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, AlarmNotifier.defaultSound())
        .putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, AlarmNotifier.alarmSound(context))
      activity.runOnUiThread {
        try {
          activity.startActivityForResult(intent, PICK_SOUND)
        } catch (e: Exception) {
          pendingPick = null
          promise.resolve(null)
        }
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != PICK_SOUND) return@OnActivityResult
      val promise = pendingPick ?: return@OnActivityResult
      pendingPick = null
      if (payload.resultCode != Activity.RESULT_OK) {
        promise.resolve(null)
        return@OnActivityResult
      }
      val picked: Uri? = if (Build.VERSION.SDK_INT >= 33) {
        payload.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri::class.java)
      } else {
        @Suppress("DEPRECATION")
        payload.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
      }
      // "Default" (or nothing) follows the phone's alarm sound.
      AlarmStore.setSoundUri(context, picked?.takeIf { it != AlarmNotifier.defaultSound() }?.toString())
      AlarmNotifier.ensureChannel(context)
      promise.resolve(AlarmNotifier.soundTitle(context))
    }

    Function("canUseFullScreen") { AlarmNotifier.canUseFullScreen(context) }

    Function("canScheduleExact") { AlarmScheduler.canScheduleExact(context) }

    Function("canDrawOverlays") { AlarmNotifier.canDrawOverlays(context) }

    Function("openOverlaySettings") {
      open(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}")))
    }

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
