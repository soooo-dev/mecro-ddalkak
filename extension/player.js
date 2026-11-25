// 재생기: background 가 단계 하나씩 이 함수를 불러 실행합니다.
(() => {
  if (window.__ddalkakPlayer) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function isVisible(el) {
    if (!el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      // 숨겨진 체크박스/라디오는 label 로 누르는 경우가 많아서 허용
      return el.tagName === "INPUT" && /checkbox|radio/.test(el.type);
    }
    const st = getComputedStyle(el);
    return st.visibility !== "hidden" && st.display !== "none";
  }

  async function resolve(step, timeoutMs) {
    const sels = [step.selector, ...(step.fallbackSelectors || [])].filter(Boolean);
    const deadline = Date.now() + timeoutMs;
    while (true) {
      for (const sel of sels) {
        const el = window.__ddalkakSelector.query(sel);
        if (el && isVisible(el) && !el.disabled) return el;
      }
      if (Date.now() > deadline) return null;
      await sleep(200);
    }
  }

  function setNativeValue(el, value) {
    // React 등은 value setter 를 가로채므로 원래 setter 로 값을 넣습니다.
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(el, value);
  }

  function mouse(el, type) {
    const r = el.getBoundingClientRect();
    const opts = { bubbles: true, cancelable: true, composed: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    const Ctor = type.startsWith("pointer") ? PointerEvent : MouseEvent;
    el.dispatchEvent(new Ctor(type, opts));
  }

  async function exec(step, options = {}) {
    const timeout = options.timeoutMs ?? 15000;
    try {
      if (step.type === "wait") {
        await sleep(step.waitMs ?? 1000);
        return { ok: true };
      }
      if (step.type === "press" && !step.selector) {
        const t = document.activeElement || document.body;
        t.dispatchEvent(new KeyboardEvent("keydown", { key: step.value || "Enter", bubbles: true, cancelable: true }));
        return { ok: true };
      }
      const el = await resolve(step, timeout);
      if (!el) return { ok: false, error: `요소를 찾지 못했어요: ${step.label}` };
      el.scrollIntoView({ block: "center", inline: "center" });

      if (step.type === "click") {
        mouse(el, "pointerdown");
        mouse(el, "mousedown");
        if (el.focus) el.focus({ preventScroll: true });
        mouse(el, "pointerup");
        mouse(el, "mouseup");
        el.click();
      } else if (step.type === "type") {
        el.focus();
        setNativeValue(el, step.value ?? "");
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (step.type === "select") {
        const v = step.value ?? "";
        const opt = Array.from(el.options).find((o) => o.value === v) || Array.from(el.options).find((o) => o.text.trim() === v);
        if (!opt) return { ok: false, error: `'${v}' 항목이 목록에 없어요.` };
        setNativeValue(el, opt.value);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (step.type === "press") {
        el.focus();
        const key = step.value || "Enter";
        const init = { key, code: key, keyCode: key === "Enter" ? 13 : 0, which: key === "Enter" ? 13 : 0, bubbles: true, cancelable: true };
        const notCanceled = el.dispatchEvent(new KeyboardEvent("keydown", init));
        el.dispatchEvent(new KeyboardEvent("keypress", init));
        el.dispatchEvent(new KeyboardEvent("keyup", init));
        // 합성 Enter 는 폼을 제출하지 않으므로 직접 제출합니다.
        if (key === "Enter" && notCanceled && el.form && el.tagName === "INPUT") {
          if (el.form.requestSubmit) el.form.requestSubmit();
          else el.form.submit();
        }
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  window.__ddalkakPlayer = { exec };
})();
