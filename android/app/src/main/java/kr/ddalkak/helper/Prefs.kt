package kr.ddalkak.helper

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** 앱 설정과 예약 정보. 비밀 변수(비밀번호)는 이 휴대폰에만 저장하고 서버로 보내지 않아요. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("ddalkak", Context.MODE_PRIVATE)

    var server: String
        get() = sp.getString("server", DEFAULT_SERVER) ?: DEFAULT_SERVER
        set(v) = sp.edit().putString("server", normalizeServer(v)).apply()

    /** 예약이 켜진 앱 매크로 (서버에서 받은 그대로) */
    var scheduled: JSONArray
        get() = runCatching { JSONArray(sp.getString("scheduled", "[]")) }.getOrDefault(JSONArray())
        set(v) = sp.edit().putString("scheduled", v.toString()).apply()

    fun variables(macroId: String): JSONObject =
        runCatching { JSONObject(sp.getString("vars:$macroId", "{}")!!) }.getOrDefault(JSONObject())

    fun saveVariables(macroId: String, vars: JSONObject) = sp.edit().putString("vars:$macroId", vars.toString()).apply()

    var lastSync: Long
        get() = sp.getLong("lastSync", 0)
        set(v) = sp.edit().putLong("lastSync", v).apply()

    companion object {
        const val DEFAULT_SERVER = "https://mecro-ddalkak.vercel.app"

        fun normalizeServer(input: String): String {
            var s = input.trim().trimEnd('/')
            if (s.isEmpty()) return DEFAULT_SERVER
            if (!s.startsWith("http://") && !s.startsWith("https://")) s = "https://$s"
            return s
        }
    }
}
