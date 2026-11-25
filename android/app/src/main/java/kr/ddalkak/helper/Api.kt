package kr.ddalkak.helper

import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** 매크로 딸깍 웹앱 API (app/api/macros). 네트워크라 메인 스레드에서 부르면 안 돼요. */
class Api(private val server: String) {
    private fun call(method: String, path: String, body: JSONObject? = null): JSONObject {
        val conn = URL(server + path).openConnection() as HttpURLConnection
        try {
            conn.requestMethod = method
            conn.connectTimeout = 10000
            conn.readTimeout = 15000
            conn.setRequestProperty("Content-Type", "application/json")
            if (body != null) {
                conn.doOutput = true
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
            val json = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
            if (code !in 200..299) throw Exception(json.optString("error").ifEmpty { "요청 실패 ($code)" })
            return json
        } catch (e: java.io.IOException) {
            throw Exception("서버에 연결하지 못했어요. 웹앱 주소를 확인해 주세요.")
        } finally {
            conn.disconnect()
        }
    }

    fun list(): JSONArray = call("GET", "/api/macros").optJSONArray("macros") ?: JSONArray()

    fun create(macro: JSONObject): JSONObject = call("POST", "/api/macros", macro).getJSONObject("macro")

    fun reportRun(macroId: String, run: JSONObject) {
        runCatching { call("POST", "/api/macros/$macroId/runs", run) }
    }
}
