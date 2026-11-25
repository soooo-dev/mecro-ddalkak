// 요소 하나를 다시 찾을 수 있는 선택자 후보들을 만듭니다.
// 형식: 일반 CSS, 또는 text="..." (보이는 글자가 정확히 같은 클릭 가능한 요소).
// 같은 형식을 Playwright도 그대로 이해합니다.
(() => {
  if (window.__ddalkakSelector) return;

  const cssEscape = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, "\\$&"));
  const attrValue = (s) => '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';

  // 빌드 도구가 만든 것처럼 보이는(매번 바뀌는) id/class 는 피합니다.
  const looksGenerated = (s) =>
    !s ||
    s.length > 40 ||
    /\d{4,}/.test(s) ||
    /^[a-f0-9]{8,}$/i.test(s) ||
    /^(css|sc|jsx|emotion|styled)-/i.test(s) ||
    /[:]/.test(s) ||
    /^(ember|react|vue|ng|radix|headlessui|mui)[-_]/i.test(s);

  const TEST_ATTRS = ["data-testid", "data-test", "data-qa", "data-cy", "data-test-id"];

  function isUnique(sel, el) {
    try {
      const found = document.querySelectorAll(sel);
      return found.length === 1 && found[0] === el;
    } catch {
      return false;
    }
  }

  function visibleText(el) {
    const t = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    return t;
  }

  const CLICKABLE = 'button, a, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], input[type="submit"], input[type="button"], label, summary';

  /** 클릭한 지점이 버튼 안쪽 아이콘/글자라면 실제 버튼 요소로 올라갑니다. */
  function clickTarget(el) {
    const c = el.closest && el.closest(CLICKABLE);
    return c || el;
  }

  function textOf(el) {
    if (el.tagName === "INPUT") return el.value || "";
    return visibleText(el);
  }

  function findByText(text) {
    const out = [];
    for (const el of document.querySelectorAll(CLICKABLE)) {
      if (textOf(el) === text) out.push(el);
    }
    if (out.length) return out;
    // 클릭 가능한 태그가 아닌 곳(div 등)에 클릭 핸들러가 달린 경우
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.children.length <= 3 && visibleText(n) === text) out.push(n);
    }
    // 가장 안쪽 요소만 남깁니다.
    return out.filter((e) => !out.some((o) => o !== e && e.contains(o)));
  }

  function textSelector(el) {
    const t = textOf(el);
    if (!t || t.length > 60) return null;
    const found = findByText(t);
    if (found.length === 1 && (found[0] === el || el.contains(found[0]) || found[0].contains(el))) {
      return "text=" + attrValue(t);
    }
    return null;
  }

  function cssPath(el) {
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      let part = cur.tagName.toLowerCase();
      if (cur.id && !looksGenerated(cur.id)) {
        parts.unshift("#" + cssEscape(cur.id));
        const sel = parts.join(" > ");
        if (isUnique(sel, el)) return sel;
        cur = cur.parentElement;
        continue;
      }
      const parent = cur.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(cur) + 1})`;
      }
      parts.unshift(part);
      const sel = parts.join(" > ");
      if (isUnique(sel, el)) return sel;
      cur = parent;
    }
    return parts.join(" > ");
  }

  function candidates(el) {
    const tag = el.tagName.toLowerCase();
    const list = [];
    const add = (s) => {
      if (s && !list.includes(s) && (s.startsWith("text=") || isUnique(s, el))) list.push(s);
    };
    if (el.id && !looksGenerated(el.id)) add("#" + cssEscape(el.id));
    for (const a of TEST_ATTRS) {
      const v = el.getAttribute(a);
      if (v) add(`[${a}=${attrValue(v)}]`);
    }
    const name = el.getAttribute("name");
    if (name) add(`${tag}[name=${attrValue(name)}]`);
    const aria = el.getAttribute("aria-label");
    if (aria) add(`${tag}[aria-label=${attrValue(aria)}]`);
    const ph = el.getAttribute("placeholder");
    if (ph) add(`${tag}[placeholder=${attrValue(ph)}]`);
    if (["button", "a", "label", "summary"].includes(tag) || el.getAttribute("role") || (tag === "input" && /submit|button/.test(el.type)) || tag === "div" || tag === "span" || tag === "li" || tag === "td") {
      add(textSelector(el));
    }
    const href = tag === "a" && el.getAttribute("href");
    if (href && href.length < 120 && !href.startsWith("javascript:")) add(`a[href=${attrValue(href)}]`);
    const classes = Array.from(el.classList).filter((c) => !looksGenerated(c)).slice(0, 3);
    if (classes.length) add(tag + classes.map((c) => "." + cssEscape(c)).join(""));
    add(cssPath(el));
    return list;
  }

  function fieldLabel(el) {
    if (el.labels && el.labels[0]) return visibleText(el.labels[0]);
    return (
      el.getAttribute("aria-label") ||
      el.getAttribute("placeholder") ||
      el.getAttribute("name") ||
      el.getAttribute("title") ||
      ""
    ).trim();
  }

  function describe(el) {
    const t = textOf(el);
    if (t && t.length <= 40) return t;
    return fieldLabel(el) || el.getAttribute("title") || el.tagName.toLowerCase();
  }

  /** 선택자 하나로 요소를 찾습니다 (재생 때 사용). */
  function query(sel) {
    if (sel.startsWith("text=")) {
      let t = sel.slice(5);
      try {
        if (t.startsWith('"')) t = JSON.parse(t);
      } catch {}
      const found = findByText(t);
      return found[0] || null;
    }
    try {
      return document.querySelector(sel);
    } catch {
      return null;
    }
  }

  window.__ddalkakSelector = { candidates, clickTarget, describe, fieldLabel, query, visibleText };
})();
