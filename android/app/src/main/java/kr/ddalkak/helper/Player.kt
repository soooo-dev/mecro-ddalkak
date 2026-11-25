package kr.ddalkak.helper

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.Intent
import android.graphics.Path
import android.os.Bundle
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * 재생기. 단계마다 화면에서 요소를 찾아 누르고, 못 찾으면 목록을 조금씩 내려 가며 찾아요.
 * 규칙은 PC 도우미(agent/lib/player.mjs)와 같아요.
 */
class Player(private val service: DdalkakService) {
    @Volatile var stopped = false

    class StepError(msg: String) : Exception(msg)

    private fun sleep(ms: Long) {
        val end = System.currentTimeMillis() + ms
        while (System.currentTimeMillis() < end) {
            if (stopped) throw StepError("중지했어요.")
            Thread.sleep(minOf(100, end - System.currentTimeMillis()).coerceAtLeast(1))
        }
    }

    private fun selectors(step: JSONObject): List<String> {
        val out = ArrayList<String>()
        step.optString("selector").takeIf { it.isNotEmpty() }?.let { out.add(it) }
        step.optJSONArray("fallbackSelectors")?.let { a -> for (i in 0 until a.length()) out.add(a.getString(i)) }
        return out
    }

    /** null: 선택자가 없는 단계. 선택자가 있는데 못 찾으면 StepError. */
    private fun find(step: JSONObject, timeoutMs: Long = 15000): N? {
        val sels = selectors(step)
        if (sels.isEmpty()) return null
        val deadline = System.currentTimeMillis() + timeoutMs
        var lastScroll = System.currentTimeMillis()
        var scrolls = 0
        while (true) {
            if (stopped) throw StepError("중지했어요.")
            val all = Nodes.snapshot(service.rootInActiveWindow)
            for (s in sels) {
                val hit = Nodes.queryAll(all, s).firstOrNull { it.enabled }
                if (hit != null) return hit
            }
            val now = System.currentTimeMillis()
            if (now > deadline) throw StepError("화면에서 찾지 못했어요: ${step.optString("label")}")
            // 2.5초 동안 안 보이면 목록을 내려서 찾아봅니다 (최대 6번).
            if (now - lastScroll > 2500 && scrolls < 6) {
                Nodes.mainScrollable(all)?.info?.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
                scrolls++
                lastScroll = now
            }
            Thread.sleep(300)
        }
    }

    private fun gesture(path: Path, durationMs: Long) {
        val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(path, 0, durationMs.coerceAtLeast(1))).build()
        val latch = CountDownLatch(1)
        val ok = service.dispatchGesture(g, object : AccessibilityService.GestureResultCallback() {
            override fun onCompleted(gestureDescription: GestureDescription?) = latch.countDown()
            override fun onCancelled(gestureDescription: GestureDescription?) = latch.countDown()
        }, null)
        if (!ok) throw StepError("화면을 누르지 못했어요.")
        latch.await(durationMs + 3000, TimeUnit.MILLISECONDS)
    }

    private fun tapAt(x: Float, y: Float, durationMs: Long = 60) = gesture(Path().apply { moveTo(x, y) }, durationMs)

    private fun at(p: JSONObject): Pair<Float, Float> {
        val (w, h) = service.screenSize()
        return Pair((p.getDouble("x") * w).toFloat(), (p.getDouble("y") * h).toFloat())
    }

    private fun press(step: JSONObject, long: Boolean) {
        val n = find(step)
        if (n != null) {
            val action = if (long) AccessibilityNodeInfo.ACTION_LONG_CLICK else AccessibilityNodeInfo.ACTION_CLICK
            // 누를 수 있는 요소는 접근성 동작으로, 아니면 손가락 흉내로 누릅니다.
            if ((if (long) n.info.isLongClickable else n.clickable) && n.info.performAction(action)) return
            tapAt(n.bounds.exactCenterX(), n.bounds.exactCenterY(), if (long) 800 else 60)
            return
        }
        val p = step.optJSONObject("point") ?: throw StepError("누를 곳이 없어요: ${step.optString("label")}")
        // 위치만 있는 단계는 화면이 바뀔 시간을 조금 줍니다.
        sleep(1200)
        val (x, y) = at(p)
        tapAt(x, y, if (long) step.optLong("durationMs", 800) else 60)
    }

    fun exec(step: JSONObject) {
        when (step.optString("type")) {
            "launch" -> {
                val pkg = step.optString("value")
                val intent = service.packageManager.getLaunchIntentForPackage(pkg)
                    ?: throw StepError("휴대폰에 '$pkg' 앱이 없어요.")
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                service.startActivity(intent)
                sleep(2500)
            }
            "tap" -> press(step, long = false)
            "longpress" -> press(step, long = true)
            "type" -> {
                val n = find(step)
                val target: AccessibilityNodeInfo? = n?.info ?: run {
                    val p = step.optJSONObject("point") ?: throw StepError("입력란이 없어요: ${step.optString("label")}")
                    val (x, y) = at(p)
                    tapAt(x, y)
                    sleep(500)
                    service.rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
                }
                target ?: throw StepError("입력란을 찾지 못했어요: ${step.optString("label")}")
                target.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
                target.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                val args = Bundle().apply {
                    putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, step.optString("value"))
                }
                if (!target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) throw StepError("글자를 넣지 못했어요: ${step.optString("label")}")
            }
            "swipe" -> {
                val a = step.optJSONObject("point") ?: throw StepError("밀 방향이 없어요.")
                val b = step.optJSONObject("to") ?: throw StepError("밀 방향이 없어요.")
                sleep(600)
                val (x1, y1) = at(a)
                val (x2, y2) = at(b)
                gesture(Path().apply { moveTo(x1, y1); lineTo(x2, y2) }, step.optLong("durationMs", 300))
            }
            "back" -> service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK)
            "press" -> {
                // 엔터: 지금 입력란에서 '완료/검색' 동작을 시도합니다 (Android 11+).
                val f = service.rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
                if (android.os.Build.VERSION.SDK_INT >= 30 && f != null) {
                    f.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.id)
                }
            }
            "wait" -> sleep(step.optLong("waitMs", 1000))
            else -> throw StepError("앱 매크로에서 쓸 수 없는 단계예요: ${step.optString("type")}")
        }
    }

    /** 매크로 실행. 결과는 웹앱 MacroRun 모양. */
    fun run(macro: JSONObject, vars: JSONObject, runId: String, onProgress: (index: Int, total: Int, label: String) -> Unit): JSONObject {
        val run = JSONObject()
            .put("id", runId)
            .put("startedAt", Iso.now())
            .put("status", "running")
        val steps = macro.getJSONArray("steps")
        val values = JSONObject()
        macro.optJSONArray("variables")?.let { a ->
            for (i in 0 until a.length()) a.getJSONObject(i).let { values.put(it.getString("name"), it.optString("defaultValue")) }
        }
        vars.keys().forEach { values.put(it, vars.get(it)) }
        var i = -1
        try {
            for (k in 0 until steps.length()) {
                i = k
                if (stopped) throw StepError("중지했어요.")
                val step = JSONObject(steps.getJSONObject(k).toString())
                val v = step.optString("variable")
                if (v.isNotEmpty() && values.has(v)) step.put("value", values.optString(v))
                onProgress(k, steps.length(), step.optString("label"))
                exec(step)
                sleep(if (step.optString("type") == "type") 300 else 900)
            }
            run.put("status", "success").put("finishedAt", Iso.now()).put("message", "모든 단계를 완료했어요")
        } catch (e: Exception) {
            run.put("status", "failed").put("finishedAt", Iso.now()).put("message", e.message ?: "실행 실패")
            if (i >= 0) run.put("failedStep", i)
        }
        return run
    }
}

object Iso {
    fun now(): String {
        val f = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US)
        f.timeZone = java.util.TimeZone.getTimeZone("UTC")
        return f.format(java.util.Date())
    }
}
