package expo.modules.pillalarm

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Plays the alarm sound and vibration in the app instead of through the notification, so the alarm can
 * ring without a heads-up banner covering the full-screen alarm.
 */
object AlarmSound {
  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private val timeout = Runnable { stopNow() }

  fun start(c: Context, sound: Uri?, fallback: Uri?, timeoutMs: Long) {
    handler.post {
      stopNow()
      // A picked sound may have been deleted since: fall back to the default alarm sound.
      player = listOfNotNull(sound, fallback).distinct().firstNotNullOfOrNull { play(c, it) }
      vibrator = vibrator(c).also {
        it.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 600, 800, 600), 0))
      }
      handler.postDelayed(timeout, timeoutMs)
    }
  }

  private fun play(c: Context, uri: Uri): MediaPlayer? {
    val p = MediaPlayer()
    return try {
      p.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      p.setDataSource(c.applicationContext, uri)
      p.isLooping = true
      p.prepare()
      p.start()
      p
    } catch (e: Exception) {
      p.release()
      null
    }
  }

  fun stop() {
    handler.post { stopNow() }
  }

  private fun stopNow() {
    handler.removeCallbacks(timeout)
    player?.run {
      try {
        stop()
      } catch (e: Exception) {
      }
      release()
    }
    player = null
    vibrator?.cancel()
    vibrator = null
  }

  @Suppress("DEPRECATION")
  private fun vibrator(c: Context): Vibrator =
    if (Build.VERSION.SDK_INT >= 31) {
      c.getSystemService(VibratorManager::class.java).defaultVibrator
    } else {
      c.getSystemService(Vibrator::class.java)
    }
}
