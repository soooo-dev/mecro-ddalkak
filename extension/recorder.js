// 녹화 탭에서만 동작하는 레코더. 사용자의 실제 조작(isTrusted)만 단계로 기록합니다.
(() => {
  if (window.top !== window || window.__ddalkakRecorder) return;
  window.__ddalkakRecorder = true;
  const S = () => window.__ddalkakSelector;

  let active = false;
  let stepCount = 0;
  const pending = new Map(); // 입력 중인 필드 -> 값
  let lastLabelClick = { el: null, at: 0 };

  const rid = () => "st_" + Math.random().toString(36).slice(2, 12);

  function send(step) {
    step.id = rid();
    step.pageUrl = location.href;
    try {
      chrome.runtime.sendMessage({ type: "REC_STEP", step });
    } catch {
      /* 확장 프로그램이 다시 로드된 경우 */
    }
  }

  function isTextField(el) {
    if (!el || !el.tagName) return false;
    if (el.tagName === "TEXTAREA") return true;
    if (el.isContentEditable) return false;
    if (el.tagName !== "INPUT") return false;
    return !/^(checkbox|radio|submit|button|reset|file|image|range|color|hidden)$/i.test(el.type || "text");
  }

  function selectorsFor(el) {
    const c = S().candidates(el);
    return { selector: c[0], fallbackSelectors: c.slice(1, 5) };
  }

  function flushField(el) {
    if (!pending.has(el)) return;
    const value = pending.get(el);
    pending.delete(el);
    const label = S().fieldLabel(el) || "입력란";
    const isPassword = el.type === "password";
    send({
      type: "type",
      label: isPassword ? `'${label}'에 비밀번호 입력` : `'${label}'에 '${value}' 입력`,
      ...selectorsFor(el),
      value: isPassword ? "" : value,
      ...(isPassword ? { variable: "비밀번호" } : {}),
    });
  }

  function flushAll(except) {
    for (const el of Array.from(pending.keys())) if (el !== except) flushField(el);
  }

  function onInput(e) {
    if (!active || !e.isTrusted) return;
    const el = e.target;
    if (isTextField(el)) pending.set(el, el.value);
  }

  function onChange(e) {
    if (!active || !e.isTrusted) return;
    const el = e.target;
    if (isTextField(el)) {
      pending.set(el, el.value);
      flushField(el);
    } else if (el.tagName === "SELECT") {
      const opt = el.options[el.selectedIndex];
      send({
        type: "select",
        label: `'${S().fieldLabel(el) || "목록"}'에서 '${opt ? opt.text.trim() : el.value}' 선택`,
        ...selectorsFor(el),
        value: el.value,
      });
    }
  }

  function onFocusOut(e) {
    if (!active) return;
    if (isTextField(e.target)) flushField(e.target);
  }

  function onKeyDown(e) {
    if (!active || !e.isTrusted) return;
    if (e.key !== "Enter" || e.isComposing) return;
    const el = e.target;
    if (!isTextField(el) || el.tagName === "TEXTAREA") return;
    pending.set(el, el.value);
    flushField(el);
    send({ type: "press", label: "Enter 키 입력", ...selectorsFor(el), value: "Enter" });
  }

  function onClick(e) {
    if (!active || !e.isTrusted) return;
    const path = e.composedPath ? e.composedPath() : [];
    if (path.some((n) => n && n.id === "__ddalkak_overlay")) return;
    let el = e.target;
    if (!el || el.nodeType !== 1) return;
    // 입력란/목록을 눌러서 포커스만 옮기는 클릭은 기록하지 않습니다.
    if (isTextField(el) || el.tagName === "SELECT" || el.tagName === "OPTION") return;
    // label 클릭이 만들어 낸 input 클릭은 중복이라 건너뜁니다.
    if (el.tagName === "INPUT" && lastLabelClick.el && Date.now() - lastLabelClick.at < 100 && lastLabelClick.el.control === el) return;
    el = S().clickTarget(el);
    if (el.tagName === "LABEL") lastLabelClick = { el, at: Date.now() };
    flushAll();
    const name = S().describe(el);
    let label = `'${name}' 클릭`;
    if (el.tagName === "INPUT" && /checkbox|radio/.test(el.type)) {
      label = `'${S().fieldLabel(el) || name}' ${el.type === "checkbox" ? "체크" : "선택"}`;
    }
    send({ type: "click", label, ...selectorsFor(el) });
  }

  // ---- 화면 오른쪽 아래의 녹화 표시 ----
  let overlay, countEl;
  function showOverlay() {
    if (overlay || !document.documentElement) return;
    overlay = document.createElement("div");
    overlay.id = "__ddalkak_overlay";
    overlay.style.cssText = "all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647;";
    const root = overlay.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        .box{font:500 13px/1.2 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard",sans-serif;display:flex;align-items:center;gap:10px;background:#111;color:#fff;padding:8px 8px 8px 14px;border-radius:999px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
        .dot{width:8px;height:8px;border-radius:50%;background:#ef4444;animation:p 1.2s infinite}
        @keyframes p{50%{opacity:.3}}
        button{all:unset;cursor:pointer;padding:6px 12px;border-radius:999px;font-weight:600}
        .done{background:#fff;color:#111}.cancel{color:#aaa}
      </style>
      <div class="box"><span class="dot"></span><span>녹화 중 · <b class="n">0</b>단계</span>
        <button class="cancel">취소</button><button class="done">완료</button></div>`;
    countEl = root.querySelector(".n");
    countEl.textContent = String(stepCount);
    root.querySelector(".done").addEventListener("click", () => {
      flushAll();
      chrome.runtime.sendMessage({ type: "REC_STOP" });
    });
    root.querySelector(".cancel").addEventListener("click", () => chrome.runtime.sendMessage({ type: "REC_CANCEL" }));
    document.documentElement.appendChild(overlay);
  }
  function hideOverlay() {
    overlay?.remove();
    overlay = null;
  }

  function start(count) {
    stepCount = count || 0;
    if (active) return;
    active = true;
    document.addEventListener("click", onClick, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onChange, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusout", onFocusOut, true);
    window.addEventListener("pagehide", () => flushAll());
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showOverlay, { once: true });
    else showOverlay();
  }
  function stop() {
    if (!active) return;
    active = false;
    flushAll();
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("input", onInput, true);
    document.removeEventListener("change", onChange, true);
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("focusout", onFocusOut, true);
    hideOverlay();
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "REC_ACTIVATE") start(msg.count);
    else if (msg.type === "REC_DEACTIVATE") stop();
    else if (msg.type === "REC_COUNT") {
      stepCount = msg.count;
      if (countEl) countEl.textContent = String(msg.count);
    }
  });

  chrome.runtime.sendMessage({ type: "REC_HELLO" }, (res) => {
    void chrome.runtime.lastError;
    if (res && res.recording) start(res.count);
  });
})();
