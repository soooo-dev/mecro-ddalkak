// 웹앱(매크로 딸깍) 페이지와 확장 프로그램을 이어 주는 다리.
// 웹앱: window.postMessage({ source: "ddalkak-app", id, type, payload })
// 확장: window.postMessage({ source: "ddalkak-ext", id, ok, data | error }) 또는 { source, event }
(() => {
  if (window.__ddalkakBridge) return;
  window.__ddalkakBridge = true;

  // 이 페이지가 매크로 딸깍 웹앱인지 확인 (<meta name="ddalkak-app">)
  const isApp = () => Boolean(document.querySelector('meta[name="ddalkak-app"]'));
  const post = (msg) => window.postMessage({ source: "ddalkak-ext", ...msg }, location.origin);

  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || e.data.source !== "ddalkak-app") return;
    if (!isApp()) return;
    const { id, type, payload } = e.data;
    try {
      chrome.runtime.sendMessage({ type: "BRIDGE", request: { type, payload, origin: location.origin } }, (res) => {
        if (chrome.runtime.lastError) return post({ id, ok: false, error: chrome.runtime.lastError.message });
        post({ id, ...(res || { ok: false, error: "응답 없음" }) });
      });
    } catch {
      post({ id, ok: false, error: "확장 프로그램을 새로고침해 주세요." });
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "EXT_EVENT" && isApp()) post({ event: msg.event });
  });

  const announce = () => {
    if (!isApp()) return;
    document.documentElement.setAttribute("data-ddalkak-extension", chrome.runtime.getManifest().version);
    post({ event: { type: "READY", version: chrome.runtime.getManifest().version } });
    chrome.runtime.sendMessage({ type: "BRIDGE", request: { type: "HELLO", origin: location.origin } }, () => void chrome.runtime.lastError);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", announce, { once: true });
  else announce();
})();
