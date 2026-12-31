package expo.modules.pillalarm

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener
import java.lang.ref.WeakReference

class PillAlarmPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(AlarmActivityListener)
}

/**
 * Lets the app's own screen appear over the lock screen and wake the display, but only while an alarm
 * is showing. The rest of the time the app stays behind the lock screen as usual.
 */
object AlarmActivityListener : ReactActivityLifecycleListener {
  private var activity = WeakReference<Activity>(null)

  /** Payload of the alarm the activity was opened for, until JS reads it. */
  @Volatile
  var pending: Bundle? = null

  override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
    this.activity = WeakReference(activity)
    // The app draws edge to edge; without this, Android paints a white strip behind the 3-button navigation bar.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) activity.window.isNavigationBarContrastEnforced = false
    handle(activity.intent)
  }

  override fun onResume(activity: Activity) {
    this.activity = WeakReference(activity)
  }

  override fun onNewIntent(intent: Intent): Boolean {
    activity.get()?.intent = intent
    return handle(intent)
  }

  private fun handle(intent: Intent?): Boolean {
    @Suppress("DEPRECATION")
    val payload = intent?.getBundleExtra(AlarmNotifier.EXTRA_PAYLOAD) ?: return false
    intent.removeExtra(AlarmNotifier.EXTRA_PAYLOAD)
    pending = payload
    activity.get()?.let { showOverLockScreen(it, true) }
    PillAlarmModule.notifyAlarm(payload)
    return false
  }

  fun currentActivity(): Activity? = activity.get()

  fun showOverLockScreen(a: Activity, show: Boolean) {
    a.runOnUiThread {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        a.setShowWhenLocked(show)
        a.setTurnScreenOn(show)
      } else {
        @Suppress("DEPRECATION")
        val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        if (show) a.window.addFlags(flags) else a.window.clearFlags(flags)
      }
      if (show) a.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      else a.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
  }
}
