package kr.ddalkak.helper

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject

/**
 * 접근성 서비스: 녹화 중이거나 실행 중일 때만 다른 앱을 보고 누릅니다.
 * 화면 위의 작은 막대(녹화 중 · 완료 / 실행 중 · 중지)도 여기서 그려요.
 */
class DdalkakService : AccessibilityService() {
    private val main = Handler(Looper.getMainLooper())
    private var recorder: Recorder? = null
    private var player: Player? = null
    private var bar: View? = null
    private var barText: TextView? = null
    private var barButton: TextView? = null

    override fun onServiceConnected() {
        instance = this
        Scheduler.sync(this)
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        hideBar()
        super.onDestroy()
    }

    override fun onInterrupt() {}

    val isBusy get() = recorder != null || player != null

    fun screenSize(): Pair<Int, Int> {
        val wm = getSystemService(WindowManager::class.java)
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            val b = wm.currentWindowMetrics.bounds
            return Pair(b.width(), b.height())
        }
        val m = DisplayMetrics()
        @Suppress("DEPRECATION")
        wm.defaultDisplay.getRealMetrics(m)
        return Pair(m.widthPixels, m.heightPixels)
    }

    // ---------------- 녹화 ----------------
    fun startRecording(pkg: String, label: String) {
        if (isBusy) {
            toast("이미 녹화나 실행 중이에요.")
            return
        }
        val intent = packageManager.getLaunchIntentForPackage(pkg) ?: run {
            toast("그 앱을 열 수 없어요.")
            return
        }
        val r = Recorder(this, pkg, label)
        r.onChange = { main.post { barText?.text = "녹화 중 · ${r.count()}단계" } }
        recorder = r
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        startActivity(intent)
        showBar("녹화 중 · 0단계", "완료", "#ef4444") { finishRecording() }
    }

    private fun finishRecording() {
        val r = recorder ?: return
        recorder = null
        hideBar()
        r.finish()
        if (r.steps.length() < 2) {
            toast("기록된 동작이 없어요.")
            openApp()
            return
        }
        val macro = r.toMacro("${r.appLabel} 매크로")
        toast("저장하는 중…")
        Thread {
            val msg = try {
                Api(Prefs(this).server).create(macro)
                "저장했어요. 웹앱에서 이름과 단계를 다듬을 수 있어요."
            } catch (e: Exception) {
                "저장하지 못했어요: ${e.message}"
            }
            main.post {
                toast(msg)
                openApp()
            }
        }.start()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val r = recorder ?: return
        if (event == null) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName || pkg == "com.android.systemui") return
        runCatching { r.onEvent(event) }
    }

    override fun onKeyEvent(event: KeyEvent?): Boolean {
        if (recorder != null && event?.keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
            recorder?.onBack()
        }
        return false
    }

    // ---------------- 실행 ----------------
    fun runMacro(macro: JSONObject, vars: JSONObject, trigger: String, done: ((JSONObject) -> Unit)? = null) {
        if (isBusy) {
            toast("이미 녹화나 실행 중이에요.")
            return
        }
        val p = Player(this)
        player = p
        val name = macro.optString("name")
        showBar("$name · 준비 중", "중지", "#3b5bfd") { p.stopped = true }
        Thread {
            val wake = wakeScreen()
            val api = Api(Prefs(this).server)
            val id = macro.optString("id")
            val runId = "run_" + java.util.UUID.randomUUID().toString().replace("-", "").take(10)
            api.reportRun(id, JSONObject().put("id", runId).put("startedAt", Iso.now()).put("status", "running"))
            val run = p.run(macro, vars, runId) { i, total, label ->
                main.post { barText?.text = "${i + 1}/$total · $label" }
            }
            api.reportRun(id, run)
            wake?.release()
            main.post {
                player = null
                hideBar()
                val ok = run.optString("status") == "success"
                toast(if (ok) "딸깍, '$name' 끝났어요" else "'$name' 멈췄어요: ${run.optString("message")}")
                done?.invoke(run)
            }
        }.start()
    }

    @Suppress("DEPRECATION")
    private fun wakeScreen(): PowerManager.WakeLock? = runCatching {
        val pm = getSystemService(PowerManager::class.java)
        pm.newWakeLock(
            PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP,
            "ddalkak:run",
        ).apply { acquire(10 * 60 * 1000L) }
    }.getOrNull()

    // ---------------- 화면 위 막대 ----------------
    private fun showBar(text: String, button: String, dot: String, onButton: () -> Unit) {
        hideBar()
        val dp = resources.displayMetrics.density
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((14 * dp).toInt(), (8 * dp).toInt(), (8 * dp).toInt(), (8 * dp).toInt())
            background = GradientDrawable().apply {
                cornerRadius = 999f
                setColor(Color.parseColor("#111111"))
            }
            elevation = 8 * dp
        }
        val d = View(this).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor(dot))
            }
        }
        box.addView(d, LinearLayout.LayoutParams((8 * dp).toInt(), (8 * dp).toInt()).apply { rightMargin = (10 * dp).toInt() })
        val t = TextView(this).apply {
            this.text = text
            setTextColor(Color.WHITE)
            textSize = 13f
            maxLines = 1
            maxWidth = (220 * dp).toInt()
            ellipsize = android.text.TextUtils.TruncateAt.END
        }
        box.addView(t)
        val b = TextView(this).apply {
            this.text = button
            setTextColor(Color.parseColor("#111111"))
            textSize = 13f
            paint.isFakeBoldText = true
            setPadding((14 * dp).toInt(), (6 * dp).toInt(), (14 * dp).toInt(), (6 * dp).toInt())
            background = GradientDrawable().apply {
                cornerRadius = 999f
                setColor(Color.WHITE)
            }
            setOnClickListener { onButton() }
        }
        box.addView(b, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { leftMargin = (10 * dp).toInt() })
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = (72 * dp).toInt()
        }
        runCatching { getSystemService(WindowManager::class.java).addView(box, lp) }
        bar = box
        barText = t
        barButton = b
    }

    private fun hideBar() {
        bar?.let { v -> runCatching { getSystemService(WindowManager::class.java).removeView(v) } }
        bar = null
        barText = null
        barButton = null
    }

    private fun toast(s: String) = main.post { Toast.makeText(this, s, Toast.LENGTH_LONG).show() }

    private fun openApp() {
        startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    companion object {
        @Volatile var instance: DdalkakService? = null
    }
}
