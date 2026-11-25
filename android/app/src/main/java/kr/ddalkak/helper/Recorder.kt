package kr.ddalkak.helper

import android.view.accessibility.AccessibilityEvent
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.roundToInt

/**
 * 녹화기. 접근성 이벤트(누름, 길게 누름, 글자 바뀜, 뒤로 가기)를 웹앱의 Step 모양 JSON 으로 바꿉니다.
 * 단계 모양은 웹앱 lib/types.ts, PC 도우미 agent/lib/steps.mjs 와 같아요.
 */
class Recorder(private val service: DdalkakService, val pkg: String, val appLabel: String) {
    val steps = JSONArray()
    private val pendingTypes = LinkedHashMap<String, JSONObject>()
    var onChange: (() -> Unit)? = null

    init {
        steps.put(step("launch", "'$appLabel' 앱 열기").put("value", pkg))
    }

    private fun rid() = "st_" + java.util.UUID.randomUUID().toString().replace("-", "").take(10)
    private fun step(type: String, label: String) = JSONObject().put("id", rid()).put("type", type).put("label", label)

    private fun push(s: JSONObject) {
        steps.put(s)
        onChange?.invoke()
    }

    private fun point(n: N): JSONObject {
        val (w, h) = service.screenSize()
        val x = (n.bounds.exactCenterX() / w).coerceIn(0f, 1f)
        val y = (n.bounds.exactCenterY() / h).coerceIn(0f, 1f)
        return JSONObject().put("x", (x * 10000).roundToInt() / 10000.0).put("y", (y * 10000).roundToInt() / 10000.0)
    }

    private fun withSelectors(s: JSONObject, sels: List<String>): JSONObject {
        if (sels.isNotEmpty()) {
            s.put("selector", sels[0])
            if (sels.size > 1) s.put("fallbackSelectors", JSONArray(sels.drop(1).take(4)))
        }
        return s
    }

    fun flushTypes() {
        for (s in pendingTypes.values) push(s)
        pendingTypes.clear()
    }

    fun onEvent(e: AccessibilityEvent) {
        val src = e.source ?: return
        val all = Nodes.snapshot(service.rootInActiveWindow)
        val n = Nodes.locate(all, src) ?: return
        when (e.eventType) {
            AccessibilityEvent.TYPE_VIEW_CLICKED, AccessibilityEvent.TYPE_VIEW_LONG_CLICKED -> {
                // 입력란을 누른 건 '입력' 단계가 대신해요.
                if (n.editable) return
                flushTypes()
                val long = e.eventType == AccessibilityEvent.TYPE_VIEW_LONG_CLICKED
                val (w, h) = service.screenSize()
                val big = n.area > 0.5 * w * h
                val sels = if (big) emptyList() else Nodes.candidates(n, all)
                val verb = if (long) "길게 누르기" else "누르기"
                val p = point(n)
                val label = if (sels.isNotEmpty()) "'${Nodes.describe(n, all)}' $verb"
                else "화면 (${(p.getDouble("x") * 100).roundToInt()}%, ${(p.getDouble("y") * 100).roundToInt()}%) $verb"
                val s = withSelectors(step(if (long) "longpress" else "tap", label), sels).put("point", p)
                if (long) s.put("durationMs", 800)
                push(s)
            }
            AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED -> {
                if (!n.editable && !src.isEditable) return
                val key = n.id.ifEmpty { "${n.cls}@${n.bounds.left},${n.bounds.top}" }
                val name = n.desc.ifEmpty { n.info.hintText?.toString() ?: "" }.ifEmpty { n.id.substringAfterLast('/') }.ifEmpty { "입력란" }
                // 입력한 글자로 찾으면 다음 실행 때 못 찾으니 글자 선택자는 뺍니다.
                val sels = Nodes.candidates(n, all, includeText = false)
                val password = n.password || e.isPassword
                val value = if (password) "" else (e.text.joinToString("").ifEmpty { n.text })
                val s = withSelectors(step("type", if (password) "'$name'에 비밀번호 입력" else "'$name'에 '$value' 입력"), sels)
                    .put("value", value)
                    .put("point", point(n))
                if (password) s.put("variable", "비밀번호")
                pendingTypes[key] = s
            }
        }
    }

    fun onBack() {
        flushTypes()
        push(step("back", "뒤로 가기"))
    }

    fun count() = steps.length() + pendingTypes.size - 1

    fun finish(): JSONArray {
        flushTypes()
        return steps
    }

    /** 서버에 저장할 매크로 */
    fun toMacro(name: String): JSONObject {
        val vars = JSONArray()
        var hasPw = false
        for (i in 0 until steps.length()) if (steps.getJSONObject(i).optString("variable") == "비밀번호") hasPw = true
        if (hasPw) vars.put(JSONObject().put("name", "비밀번호").put("label", "비밀번호").put("defaultValue", "").put("secret", true))
        return JSONObject()
            .put("name", name)
            .put("platform", "android")
            .put("runner", "phone")
            .put("targetUrl", "android-app://$pkg")
            .put("steps", steps)
            .put("variables", vars)
    }
}
