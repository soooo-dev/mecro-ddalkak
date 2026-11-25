package kr.ddalkak.helper

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * 예약 실행. 웹앱에서 정한 예약(schedule)을 서버에서 받아 와 이 휴대폰의 알람으로 겁니다.
 * 계산 규칙은 크롬 확장·PC 도우미의 nextRunAt 과 같아요 (휴대폰 시간 기준).
 */
object Scheduler {
    private const val SYNC_EVERY_MS = 30 * 60 * 1000L

    fun nextRunAt(s: JSONObject?, now: Long = System.currentTimeMillis()): Long? {
        if (s == null || !s.optBoolean("enabled")) return null
        val t = s.optString("time").split(":").map { it.toIntOrNull() ?: 0 }
        val (h, m, sec) = Triple(t.getOrElse(0) { 0 }, t.getOrElse(1) { 0 }, t.getOrElse(2) { 0 })
        val kind = s.optString("kind")
        if (kind == "once") {
            val d = s.optString("date").split("-").map { it.toIntOrNull() ?: 0 }
            if (d.size < 3) return null
            val c = Calendar.getInstance().apply { set(d[0], d[1] - 1, d[2], h, m, sec); set(Calendar.MILLISECOND, 0) }
            return c.timeInMillis.takeIf { it > now }
        }
        val days = HashSet<Int>()
        s.optJSONArray("weekdays")?.let { for (i in 0 until it.length()) days.add(it.getInt(i)) }
        for (add in 0..7) {
            val c = Calendar.getInstance().apply {
                timeInMillis = now
                add(Calendar.DAY_OF_MONTH, add)
                set(Calendar.HOUR_OF_DAY, h); set(Calendar.MINUTE, m); set(Calendar.SECOND, sec); set(Calendar.MILLISECOND, 0)
            }
            if (c.timeInMillis <= now) continue
            val dow = c.get(Calendar.DAY_OF_WEEK) - 1 // 0=일
            if (kind == "daily" || dow in days) return c.timeInMillis
        }
        return null
    }

    private fun pending(ctx: Context, macroId: String?, create: Boolean): PendingIntent? {
        val i = Intent(ctx, AlarmReceiver::class.java).setAction(if (macroId == null) "sync" else "run:$macroId")
        if (macroId != null) i.putExtra("macroId", macroId)
        val flags = PendingIntent.FLAG_IMMUTABLE or (if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE)
        return PendingIntent.getBroadcast(ctx, (macroId ?: "sync").hashCode(), i, flags)
    }

    /** 이 휴대폰이 맡은 앱 매크로 (휴대폰 도우미 앱으로 만든 것) */
    fun isMine(m: JSONObject) = m.optString("platform") == "android" && m.optString("runner") == "phone"

    /** 서버에서 예약을 받아 알람을 다시 겁니다. 네트워크가 안 되면 저장해 둔 목록으로 걸어요. */
    fun sync(ctx: Context, done: (() -> Unit)? = null) {
        val app = ctx.applicationContext
        Thread {
            val prefs = Prefs(app)
            runCatching {
                val list = Api(prefs.server).list()
                val mine = JSONArray()
                for (i in 0 until list.length()) {
                    val m = list.getJSONObject(i)
                    if (isMine(m) && m.optJSONObject("schedule")?.optBoolean("enabled") == true) mine.put(m)
                }
                prefs.scheduled = mine
                prefs.lastSync = System.currentTimeMillis()
            }
            arm(app)
            done?.invoke()
        }.start()
    }

    fun arm(ctx: Context) {
        val prefs = Prefs(ctx)
        val am = ctx.getSystemService(AlarmManager::class.java)
        val list = prefs.scheduled
        val keep = HashSet<String>()
        for (i in 0 until list.length()) {
            val m = list.getJSONObject(i)
            val id = m.optString("id")
            val at = nextRunAt(m.optJSONObject("schedule")) ?: continue
            keep.add(id)
            val pi = pending(ctx, id, true)!!
            if (android.os.Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            }
        }
        // 지워진 예약은 알람도 지웁니다.
        val prev = ctx.getSharedPreferences("ddalkak", Context.MODE_PRIVATE).getStringSet("armed", emptySet()) ?: emptySet()
        for (id in prev - keep) pending(ctx, id, false)?.let { am.cancel(it) }
        ctx.getSharedPreferences("ddalkak", Context.MODE_PRIVATE).edit().putStringSet("armed", keep).apply()
        // 웹에서 바꾼 예약을 가져오려고 30분마다 다시 확인합니다.
        am.setInexactRepeating(AlarmManager.RTC, System.currentTimeMillis() + SYNC_EVERY_MS, SYNC_EVERY_MS, pending(ctx, null, true)!!)
    }

    fun nextLabel(m: JSONObject): String? {
        val at = nextRunAt(m.optJSONObject("schedule")) ?: return null
        val f = java.text.SimpleDateFormat("M/d(E) HH:mm", java.util.Locale.KOREA)
        return f.format(java.util.Date(at))
    }
}

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("macroId")
        if (id == null) {
            Scheduler.sync(context)
            return
        }
        val pr = goAsync()
        // 실행 직전에 최신 매크로를 받아 오고, 안 되면 저장해 둔 걸로 실행해요.
        Scheduler.sync(context) {
            val prefs = Prefs(context)
            var macro: JSONObject? = null
            val list = prefs.scheduled
            for (i in 0 until list.length()) if (list.getJSONObject(i).optString("id") == id) macro = list.getJSONObject(i)
            val svc = DdalkakService.instance
            val m = macro
            if (m != null && svc != null) {
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    svc.runMacro(m, prefs.variables(id), "schedule")
                }
            }
            pr.finish()
        }
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Scheduler.sync(context)
    }
}
