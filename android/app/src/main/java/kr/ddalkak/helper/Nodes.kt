package kr.ddalkak.helper

import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo

/**
 * 화면 요소 트리의 사본. 선택자 규칙은 PC 도우미(agent/lib/ui-tree.mjs)와 같아요:
 * id=<resource-id>, text=<글자>, desc=<설명>, && 로 묶기.
 */
class N(
    val info: AccessibilityNodeInfo,
    val parent: N?,
) {
    val children = ArrayList<N>()
    val text: String = info.text?.toString() ?: ""
    val id: String = info.viewIdResourceName ?: ""
    val desc: String = info.contentDescription?.toString() ?: ""
    val cls: String = info.className?.toString() ?: ""
    val clickable = info.isClickable
    val editable = info.isEditable
    val password = info.isPassword
    val enabled = info.isEnabled
    val scrollable = info.isScrollable
    val bounds = Rect().also { info.getBoundsInScreen(it) }
    val area: Long get() = maxOf(0, bounds.width()).toLong() * maxOf(0, bounds.height()).toLong()

    fun isDescendantOf(a: N): Boolean {
        var p = parent
        while (p != null) {
            if (p === a) return true
            p = p.parent
        }
        return false
    }
}

object Nodes {
    /** 지금 화면(가장 위 앱 창)의 요소를 모두 모읍니다. */
    fun snapshot(root: AccessibilityNodeInfo?): List<N> {
        val out = ArrayList<N>()
        if (root == null) return out
        fun walk(info: AccessibilityNodeInfo, parent: N?, depth: Int) {
            if (depth > 60 || out.size > 3000) return
            val n = N(info, parent)
            parent?.children?.add(n)
            out.add(n)
            for (i in 0 until info.childCount) {
                val c = info.getChild(i) ?: continue
                walk(c, n, depth + 1)
            }
        }
        walk(root, null, 0)
        return out
    }

    fun textOf(n: N, all: List<N>): String {
        if (n.text.isNotBlank()) return n.text.trim()
        if (n.desc.isNotBlank()) return n.desc.trim()
        return all.filter { it !== n && it.isDescendantOf(n) && (it.text.isNotBlank() || it.desc.isNotBlank()) }
            .joinToString(" ") { (it.text.ifBlank { it.desc }).trim() }
            .trim()
    }

    private fun matches(n: N, sel: String, all: List<N>): Boolean =
        sel.split("&&").all { part ->
            val i = part.indexOf('=')
            if (i < 0) return@all false
            val k = part.substring(0, i).trim()
            val v = part.substring(i + 1)
            when (k) {
                "id" -> n.id == v
                // 글자가 없는 버튼은 안쪽 글자로 찾지만, 목록 같은 큰 묶음은 제외합니다.
                "text" -> n.text == v || (n.text.isEmpty() && n.clickable && textOf(n, all) == v)
                "desc" -> n.desc == v
                else -> false
            }
        }

    /** 선택자에 맞는 요소 (버튼과 안쪽 글자가 같이 맞으면 바깥쪽만) */
    fun queryAll(all: List<N>, sel: String): List<N> {
        val hits = all.filter { it.area > 0 && matches(it, sel, all) }
        val set = hits.toHashSet()
        return hits.filter { h ->
            var p = h.parent
            var ok = true
            while (p != null) {
                if (p in set) { ok = false; break }
                p = p.parent
            }
            ok
        }
    }

    fun candidates(n: N, all: List<N>, includeText: Boolean = true): List<String> {
        val list = ArrayList<String>()
        fun add(s: String) {
            if (s !in list && queryAll(all, s).size == 1) list.add(s)
        }
        val t = if (n.password || !includeText) "" else textOf(n, all)
        if (n.id.isNotEmpty() && t.isNotEmpty() && t.length <= 40) add("id=${n.id}&&text=$t")
        if (n.id.isNotEmpty()) add("id=${n.id}")
        if (n.desc.isNotEmpty() && includeText) add("desc=${n.desc}")
        if (t.isNotEmpty() && t.length <= 40) add("text=$t")
        return list
    }

    fun describe(n: N, all: List<N>): String {
        val t = if (n.password) "" else textOf(n, all)
        if (t.isNotEmpty()) return if (t.length > 30) t.take(30) + "…" else t
        if (n.id.isNotEmpty()) return n.id.substringAfterLast('/')
        return n.cls.substringAfterLast('.').ifEmpty { "화면" }
    }

    /** 이벤트로 받은 요소를 사본 트리에서 찾습니다 (같은 위치·id·종류). */
    fun locate(all: List<N>, info: AccessibilityNodeInfo): N? {
        val r = Rect().also { info.getBoundsInScreen(it) }
        val id = info.viewIdResourceName ?: ""
        val cls = info.className?.toString() ?: ""
        return all.firstOrNull { it.bounds == r && it.id == id && it.cls == cls }
            ?: all.firstOrNull { it.bounds == r }
    }

    /** 가장 큰 스크롤 가능한 요소 (못 찾을 때 내려 보기용) */
    fun mainScrollable(all: List<N>): N? = all.filter { it.scrollable }.maxByOrNull { it.area }
}
