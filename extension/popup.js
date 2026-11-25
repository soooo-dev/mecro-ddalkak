const el = document.getElementById("content");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = (iso) => new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

chrome.runtime.sendMessage({ type: "POPUP_STATUS" }, (s) => {
  if (!s) return (el.textContent = "상태를 불러오지 못했어요.");
  let html = "";
  if (s.recording) {
    html += `<div class="card"><div class="rec"><span class="dot"></span>녹화 중 · ${s.recording.count}단계</div>
      <div class="muted">${esc(s.recording.startUrl)}</div>
      <button id="stop">녹화 완료</button><button id="cancel" class="ghost">취소</button></div>`;
  }
  html += `<div class="card"><b>예약된 매크로</b>`;
  html += s.scheduled.length
    ? `<ul>${s.scheduled.map((a) => `<li><span>${esc(a.name)}</span><span class="muted">${fmt(a.nextRunAt)}</span></li>`).join("")}</ul>`
    : `<div class="muted">아직 없어요.</div>`;
  html += `</div>`;
  if (s.history.length) {
    html += `<div class="card"><b>최근 실행</b><ul>${s.history
      .map((h) => `<li><span>${esc(h.name)}</span><span class="muted">${h.status === "success" ? "✓ 성공" : "✕ 실패"}</span></li>`)
      .join("")}</ul></div>`;
  }
  const app = s.appOrigin || "http://localhost:3000";
  html += `<a class="btn" href="${esc(app)}/macros" target="_blank">매크로 딸깍 열기</a>`;
  el.className = "";
  el.innerHTML = html;
  document.getElementById("stop")?.addEventListener("click", () => chrome.runtime.sendMessage({ type: "REC_STOP" }, () => window.close()));
  document.getElementById("cancel")?.addEventListener("click", () => chrome.runtime.sendMessage({ type: "REC_CANCEL" }, () => window.close()));
});
