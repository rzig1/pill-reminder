package expo.modules.pillalarm

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** A repeating alarm slot. weekday: -1 = every day, 0 (Sunday) .. 6 (Saturday). */
data class AlarmEntry(
  val id: String,
  val hour: Int,
  val minute: Int,
  val weekday: Int,
  val title: String,
  val body: String,
) {
  val time: String get() = "%02d:%02d".format(hour, minute)

  fun toJson(): JSONObject = JSONObject()
    .put("id", id).put("hour", hour).put("minute", minute).put("weekday", weekday)
    .put("title", title).put("body", body)

  companion object {
    fun fromJson(o: JSONObject) = AlarmEntry(
      o.getString("id"), o.getInt("hour"), o.getInt("minute"), o.optInt("weekday", -1),
      o.optString("title"), o.optString("body"),
    )

    fun fromMap(m: Map<String, Any?>) = AlarmEntry(
      m["id"].toString(),
      (m["hour"] as Number).toInt(),
      (m["minute"] as Number).toInt(),
      (m["weekday"] as? Number)?.toInt() ?: -1,
      m["title"]?.toString() ?: "",
      m["body"]?.toString() ?: "",
    )
  }
}

/** One-off alarm (snooze or test) at an absolute time. */
data class OneShot(val entry: AlarmEntry, val at: Long) {
  fun toJson(): JSONObject = entry.toJson().put("at", at)

  companion object {
    fun fromJson(o: JSONObject) = OneShot(AlarmEntry.fromJson(o), o.getLong("at"))
  }
}

/** Labels shown by native code, set from JS so they follow the app language. */
data class AlarmLabels(val channelName: String, val taken: String, val snooze: String)

/** Persists everything the alarm engine needs to survive reboots and process death. */
object AlarmStore {
  private const val PREFS = "pill_alarm"
  private const val KEY_ENTRIES = "entries"
  private const val KEY_ONESHOTS = "oneshots"
  private const val KEY_EVENTS = "events"
  private const val KEY_LABELS = "labels"
  private const val KEY_SOUND = "sound"

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun entries(c: Context): List<AlarmEntry> = readArray(c, KEY_ENTRIES).map(AlarmEntry::fromJson)

  fun setEntries(c: Context, list: List<AlarmEntry>) =
    prefs(c).edit().putString(KEY_ENTRIES, JSONArray(list.map { it.toJson() }).toString()).apply()

  fun oneShots(c: Context): List<OneShot> = readArray(c, KEY_ONESHOTS).map(OneShot::fromJson)

  fun setOneShots(c: Context, list: List<OneShot>) =
    prefs(c).edit().putString(KEY_ONESHOTS, JSONArray(list.map { it.toJson() }).toString()).apply()

  fun labels(c: Context): AlarmLabels {
    val o = prefs(c).getString(KEY_LABELS, null)?.let { JSONObject(it) }
    return AlarmLabels(
      o?.optString("channelName") ?: "Medication alarms",
      o?.optString("taken") ?: "Taken",
      o?.optString("snooze") ?: "Snooze",
    )
  }

  fun setLabels(c: Context, l: AlarmLabels) = prefs(c).edit().putString(
    KEY_LABELS,
    JSONObject().put("channelName", l.channelName).put("taken", l.taken).put("snooze", l.snooze).toString(),
  ).apply()

  /** Alarm sound picked by the user; null means the phone's default alarm sound. */
  fun soundUri(c: Context): String? = prefs(c).getString(KEY_SOUND, null)

  fun setSoundUri(c: Context, uri: String?) =
    prefs(c).edit().apply { if (uri == null) remove(KEY_SOUND) else putString(KEY_SOUND, uri) }.apply()

  /** Actions taken from the notification while the JS app may not be running. */
  @Synchronized
  fun pushEvent(c: Context, event: JSONObject) {
    val arr = JSONArray(prefs(c).getString(KEY_EVENTS, "[]"))
    arr.put(event)
    prefs(c).edit().putString(KEY_EVENTS, arr.toString()).commit()
  }

  @Synchronized
  fun drainEvents(c: Context): List<JSONObject> {
    val arr = JSONArray(prefs(c).getString(KEY_EVENTS, "[]"))
    prefs(c).edit().putString(KEY_EVENTS, "[]").commit()
    return (0 until arr.length()).map { arr.getJSONObject(it) }
  }

  private fun readArray(c: Context, key: String): List<JSONObject> {
    val arr = JSONArray(prefs(c).getString(key, "[]"))
    return (0 until arr.length()).map { arr.getJSONObject(it) }
  }
}
