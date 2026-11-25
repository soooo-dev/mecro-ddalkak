package kr.ddalkak.helper

import android.app.Activity
import android.app.AlarmManager
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject

/** 첫 화면: 권한 켜기, 웹앱 주소, 녹화 시작, 내 앱 매크로 실행 */
class MainActivity : Activity() {
    private val c = object {
        val bg = Color.parseColor("#f7f7f8")
        val surface = Color.WHITE
        val surface2 = Color.parseColor("#f1f1f3")
        val border = Color.parseColor("#e4e4e7")
        val fg = Color.parseColor("#18181b")
        val muted = Color.parseColor("#71717a")
        val accent = Color.parseColor("#3b5bfd")
        val accentSoft = Color.parseColor("#eef1ff")
        val success = Color.parseColor("#16a34a")
        val danger = Color.parseColor("#dc2626")
        val dangerSoft = Color.parseColor("#fef2f2")
        val warningSoft = Color.parseColor("#fffbeb")
        val warning = Color.parseColor("#b45309")
    }
    private lateinit var root: LinearLayout
    private lateinit var prefs: Prefs
    private var macros = JSONArray()
    private var loadError: String? = null

    private val dp get() = resources.displayMetrics.density
    private fun px(v: Int) = (v * dp).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(px(16), px(20), px(16), px(32))
        }
        setContentView(ScrollView(this).apply {
            setBackgroundColor(c.bg)
            isFillViewport = true
            addView(root)
        })
    }

    override fun onResume() {
        super.onResume()
        render()
        load()
    }

    private fun serviceOn(): Boolean {
        val enabled = Settings.Secure.getString(contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
        val me = ComponentName(this, DdalkakService::class.java).flattenToString()
        return enabled.split(':').any { it.equals(me, ignoreCase = true) } && DdalkakService.instance != null
    }

    private fun load() {
        Thread {
            val r = runCatching { Api(prefs.server).list() }
            runOnUiThread {
                r.onSuccess {
                    val out = JSONArray()
                    for (i in 0 until it.length()) if (it.getJSONObject(i).optString("platform") == "android") out.put(it.getJSONObject(i))
                    macros = out
                    loadError = null
                }.onFailure { loadError = it.message }
                render()
            }
        }.start()
        Scheduler.sync(this)
    }

    // ---------------- 화면 ----------------
    private fun render() {
        root.removeAllViews()
        root.addView(logo())
        root.addView(text("한 번 해 보이면, 다음부터는 딸깍.", 14f, c.muted).apply { setPadding(0, px(6), 0, px(18)) })

        val on = serviceOn()
        if (!on) {
            root.addView(card(c.warningSoft) {
                addView(text("1. 접근성 권한을 켜 주세요", 16f, c.fg, bold = true))
                addView(text("설정 → 접근성 → 설치된 앱 → '매크로 딸깍 도우미'를 켜요. 녹화나 실행할 때만 다른 앱 화면을 봐요.", 14f, c.muted).pad(top = 6))
                addView(text("'제한된 설정' 이라고 막히면: 설정 → 애플리케이션 → 딸깍 도우미 → 오른쪽 위 ⋮ → '제한된 설정 허용' 후 다시 켜 주세요.", 13f, c.warning).pad(top = 8))
                addView(button("접근성 설정 열기", primary = true) {
                    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                }.pad(top = 12))
                addView(button("앱 정보 열기 (제한된 설정 허용)", primary = false) {
                    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                }.pad(top = 8))
            })
        }

        if (android.os.Build.VERSION.SDK_INT >= 31 && !getSystemService(AlarmManager::class.java).canScheduleExactAlarms()) {
            root.addView(card(c.surface) {
                addView(text("정확한 시각 예약 허용", 15f, c.fg, bold = true))
                addView(text("예약이 열리는 그 순간에 실행하려면 '알람 및 리마인더' 권한이 필요해요.", 14f, c.muted).pad(top = 4))
                addView(button("허용하러 가기", primary = false) {
                    startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName")))
                }.pad(top = 10))
            })
        }

        root.addView(button("●  녹화로 새 매크로 만들기", primary = true, big = true, enabled = on) { pickApp() }.pad(top = 4, bottom = 18))

        root.addView(text("내 앱 매크로", 20f, c.fg, bold = true).pad(bottom = 8))
        when {
            loadError != null -> root.addView(card(c.dangerSoft) {
                addView(text("목록을 불러오지 못했어요", 15f, c.danger, bold = true))
                addView(text(loadError ?: "", 13f, c.muted).pad(top = 4))
            })
            macros.length() == 0 -> root.addView(card(c.surface) {
                gravity = Gravity.CENTER_HORIZONTAL
                addView(text("🧘", 30f, c.fg).apply { gravity = Gravity.CENTER })
                addView(text("아직 앱 매크로가 없어요", 16f, c.fg, bold = true).apply { gravity = Gravity.CENTER }.pad(top = 6))
                addView(text("예약 앱에서 평소처럼 한 번 눌러 보면 그대로 매크로가 돼요.", 14f, c.muted).apply { gravity = Gravity.CENTER }.pad(top = 4))
            })
            else -> for (i in 0 until macros.length()) root.addView(macroCard(macros.getJSONObject(i), on))
        }

        root.addView(serverCard().pad(top = 18))
    }

    private fun macroCard(m: JSONObject, on: Boolean): View = card(c.surface) {
        val row = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val info = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.VERTICAL }
        info.addView(text(m.optString("name"), 16f, c.fg, bold = true))
        val pkg = m.optString("targetUrl").removePrefix("android-app://")
        val steps = m.optJSONArray("steps")?.length() ?: 0
        val sched = Scheduler.nextLabel(m)
        val mine = Scheduler.isMine(m)
        val meta = buildString {
            append("$pkg · ${steps}단계")
            if (sched != null) append(if (mine) "\n다음 예약: $sched" else "\n예약은 PC 도우미가 맡아요")
            m.optJSONObject("lastRun")?.let { r ->
                append("\n최근 실행: ${if (r.optString("status") == "success") "성공" else if (r.optString("status") == "failed") "실패 · ${r.optString("message")}" else "실행 중"}")
            }
        }
        info.addView(text(meta, 13f, c.muted).pad(top = 4))
        row.addView(info, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        row.addView(button("실행", primary = true, enabled = on) { askAndRun(m) }.apply { minWidth = px(72) })
        addView(row)
    }.pad(bottom = 10)

    private fun serverCard(): View = card(c.surface2) {
        addView(text("웹앱 주소", 14f, c.fg, bold = true))
        addView(text("PC의 매크로 딸깍과 같은 주소를 넣으면 매크로가 함께 보여요. 웹에서 이름을 다듬고 예약을 걸 수 있어요.", 13f, c.muted).pad(top = 4))
        val input = EditText(this@MainActivity).apply {
            setText(prefs.server)
            textSize = 14f
            setSingleLine()
            inputType = InputType.TYPE_TEXT_VARIATION_URI
            background = rounded(c.surface, c.border)
            setPadding(px(12), px(10), px(12), px(10))
        }
        addView(input, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = px(10) })
        addView(button("저장하고 다시 불러오기", primary = false) {
            prefs.server = input.text.toString()
            Toast.makeText(this@MainActivity, "저장했어요", Toast.LENGTH_SHORT).show()
            load()
        }.pad(top = 8))
    }

    // ---------------- 동작 ----------------
    private fun pickApp() {
        val pm = packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = pm.queryIntentActivities(intent, 0)
            .filter { it.activityInfo.packageName != packageName }
            .map { Pair(it.loadLabel(pm).toString(), it.activityInfo.packageName) }
            .distinctBy { it.second }
            .sortedBy { it.first }
        AlertDialog.Builder(this)
            .setTitle("어떤 앱을 녹화할까요?")
            .setItems(apps.map { it.first }.toTypedArray()) { _, i ->
                val (label, pkg) = apps[i]
                AlertDialog.Builder(this)
                    .setTitle("'$label' 녹화")
                    .setMessage("앱이 열리면 평소처럼 로그인하고 예약해 주세요. 끝나면 화면 아래 검은 막대의 '완료'를 누르세요.\n\n한 번 누르고 화면이 바뀌면 다음을 눌러 주세요.")
                    .setPositiveButton("녹화 시작") { _, _ -> DdalkakService.instance?.startRecording(pkg, label) }
                    .setNegativeButton("취소", null)
                    .show()
            }
            .show()
    }

    private fun askAndRun(m: JSONObject) {
        val id = m.optString("id")
        val saved = prefs.variables(id)
        val secrets = ArrayList<JSONObject>()
        m.optJSONArray("variables")?.let { for (i in 0 until it.length()) if (it.getJSONObject(i).optBoolean("secret")) secrets.add(it.getJSONObject(i)) }
        if (secrets.isEmpty()) {
            DdalkakService.instance?.runMacro(m, saved, "manual") { load() }
            return
        }
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(px(20), px(8), px(20), 0) }
        val inputs = secrets.map { v ->
            EditText(this).apply {
                hint = v.optString("label")
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                setText(saved.optString(v.optString("name")))
            }.also { box.addView(it) }
        }
        val keep = CheckBox(this).apply { text = "예약 실행용으로 이 휴대폰에 저장"; isChecked = saved.length() > 0 }
        box.addView(keep)
        AlertDialog.Builder(this)
            .setTitle("실행할 때 쓸 값")
            .setView(box)
            .setPositiveButton("실행") { _, _ ->
                val vars = JSONObject(saved.toString())
                secrets.forEachIndexed { i, v -> vars.put(v.optString("name"), inputs[i].text.toString()) }
                prefs.saveVariables(id, if (keep.isChecked) vars else JSONObject())
                DdalkakService.instance?.runMacro(m, vars, "manual") { load() }
            }
            .setNegativeButton("취소", null)
            .show()
    }

    // ---------------- 작은 UI 도우미 ----------------
    private fun rounded(fill: Int, stroke: Int? = null, radius: Float = 14f) = GradientDrawable().apply {
        cornerRadius = radius * dp
        setColor(fill)
        if (stroke != null) setStroke(px(1), stroke)
    }

    private fun logo(): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        addView(TextView(this@MainActivity).apply {
            text = "➤"
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            textSize = 13f
            background = rounded(c.accent, radius = 8f)
        }, LinearLayout.LayoutParams(px(28), px(28)).apply { rightMargin = px(8) })
        addView(text("매크로 딸깍 도우미", 18f, c.fg, bold = true))
    }

    private fun text(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
        text = s
        textSize = size
        setTextColor(color)
        setLineSpacing(0f, 1.2f)
        if (bold) typeface = Typeface.DEFAULT_BOLD
    }

    private fun button(label: String, primary: Boolean, big: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) =
        Button(this).apply {
            text = label
            isAllCaps = false
            textSize = if (big) 16f else 14f
            typeface = Typeface.DEFAULT_BOLD
            stateListAnimator = null
            minHeight = px(if (big) 52 else 42)
            setTextColor(if (primary) Color.WHITE else c.fg)
            background = if (primary) rounded(c.accent) else rounded(c.surface, c.border)
            isEnabled = enabled
            alpha = if (enabled) 1f else 0.5f
            setOnClickListener { onClick() }
        }

    private fun card(fill: Int, body: LinearLayout.() -> Unit): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(px(16), px(16), px(16), px(16))
        background = rounded(fill, if (fill == c.surface) c.border else null, 16f)
        body()
    }.also { it.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = px(12) } }

    private fun <T : View> T.pad(top: Int = 0, bottom: Int = 0): T {
        val lp = (layoutParams as? ViewGroup.MarginLayoutParams)
            ?: LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lp.topMargin += px(top)
        lp.bottomMargin += px(bottom)
        layoutParams = lp
        return this
    }
}
