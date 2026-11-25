// 앱 안 브라우저(WebView)용 레코더. extension/recorder.js 와 같은 규칙으로 단계를 기록하고,
// chrome.runtime 대신 window.ReactNativeWebView.postMessage 로 앱에 보냅니다.
// 녹화 표시(완료/취소)는 앱 화면 아래쪽에 있어서 여기서는 그리지 않아요.
(() => {
  if (window.top !== window || window.__ddalkakRecorder) return;
  window.__ddalkakRecorder = true;
  const S = () => window.__ddalkakSelector;

  const pending = new Map(); // 입력 중인 필드 -> 값
  let lastLabelClick = { el: null, at: 0 };
  const rid = () => "st_" + Math.random().toString(36).slice(2, 12);

  function post(msg) {
    try {
      window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    } catch {}
  }

  function send(step) {
    step.id = rid();
    step.pageUrl = location.href;
    post({ source: "ddalkak", type: "REC_STEP", step });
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

  function flushAll() {
    for (const el of Array.from(pending.keys())) flushField(el);
  }

  document.addEventListener(
    "input",
    (e) => {
      if (e.isTrusted && isTextField(e.target)) pending.set(e.target, e.target.value);
    },
    true,
  );

  document.addEventListener(
    "change",
    (e) => {
      if (!e.isTrusted) return;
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
    },
    true,
  );

  document.addEventListener("focusout", (e) => isTextField(e.target) && flushField(e.target), true);

  document.addEventListener(
    "keydown",
    (e) => {
      if (!e.isTrusted || e.key !== "Enter" || e.isComposing) return;
      const el = e.target;
      if (!isTextField(el) || el.tagName === "TEXTAREA") return;
      pending.set(el, el.value);
      flushField(el);
      send({ type: "press", label: "Enter 키 입력", ...selectorsFor(el), value: "Enter" });
    },
    true,
  );

  // 휴대폰에서 탭하면 click 이벤트가 그대로 옵니다.
  document.addEventListener(
    "click",
    (e) => {
      if (!e.isTrusted) return;
      let el = e.target;
      if (!el || el.nodeType !== 1) return;
      if (isTextField(el) || el.tagName === "SELECT" || el.tagName === "OPTION") return;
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
    },
    true,
  );

  window.addEventListener("pagehide", flushAll);
  // 앱이 '완료'를 누르면 입력 중이던 값까지 보내고 알려 줍니다.
  window.__ddalkakFlush = () => {
    flushAll();
    post({ source: "ddalkak", type: "REC_FLUSHED" });
  };
})();
