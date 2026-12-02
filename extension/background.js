// 매크로 딸깍 확장 프로그램 - 녹화, 재생, 예약 실행을 관리합니다.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rid = (p) => p + "_" + Math.random().toString(36).slice(2, 12);

// ---------------- 저장소 ----------------
const session = {
  get: async (k) => (await chrome.storage.session.get(k))[k],
  set: (k, v) => chrome.storage.session.set({ [k]: v }),
  del: (k) => chrome.storage.session.remove(k),
};
const local = {
  get: async (k) => (await chrome.storage.local.get(k))[k],
  set: (k, v) => chrome.storage.local.set({ [k]: v }),
  del: (k) => chrome.storage.local.remove(k),
};

// 녹화 상태 변경을 한 번에 하나씩 처리 (단계가 빠르게 들어와도 유실되지 않게)
let recLock = Promise.resolve();
function withRecLock(fn) {
  const next = recLock.then(fn, fn);
  recLock = next.catch(() => {});
  return next;
}

// ---------------- 웹앱 연결 (bridge) ----------------
// 명령을 따를 웹앱 주소. 웹앱에서 받은 zip 에는 그 주소가 app-origin.json 에 들어 있어요.
// 비어 있으면(저장소 폴더를 바로 불러온 개발용) 내 PC 의 localhost / 127.0.0.1 만 믿습니다.
let allowedOriginsCache;
async function allowedOrigins() {
  if (!allowedOriginsCache) {
    try {
      const res = await fetch(chrome.runtime.getURL("app-origin.json"));
      const list = (await res.json()).origins;
      allowedOriginsCache = Array.isArray(list) ? list.filter((o) => typeof o === "string") : [];
    } catch {
      allowedOriginsCache = [];
    }
  }
  return allowedOriginsCache;
}

async function isAppOrigin(origin) {
  if (!origin) return false;
  const list = await allowedOrigins();
  if (list.length) return list.includes(origin);
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

/** 메시지를 보낸 탭의 실제 주소 (페이지가 꾸며 낼 수 없는 값) */
function senderOrigin(sender) {
  if (sender.origin) return sender.origin;
  try {
    return new URL(sender.url).origin;
  } catch {
    return null;
  }
}

async function broadcast(event) {
  const tabs = (await session.get("bridgeTabs")) || [];
  for (const id of tabs) {
    chrome.tabs.sendMessage(id, { type: "EXT_EVENT", event }).catch(() => {});
  }
}

async function registerBridgeTab(tabId, origin) {
  const tabs = new Set((await session.get("bridgeTabs")) || []);
  tabs.add(tabId);
  await session.set("bridgeTabs", [...tabs]);
  if (origin) await local.set("appOrigin", origin);
}

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const tabs = ((await session.get("bridgeTabs")) || []).filter((t) => t !== tabId);
  await session.set("bridgeTabs", tabs);
  const rec = await session.get("recording");
  if (rec && rec.tabId === tabId) await finishRecording(false);
});

async function reportToApp(macroId, run) {
  const origin = await local.get("appOrigin");
  if (!origin || !macroId) return;
  try {
    await fetch(`${origin}/api/macros/${encodeURIComponent(macroId)}/runs`, {
      method: "POST",
      credentials: "include", // 웹앱에 비밀번호가 걸려 있으면 로그인 쿠키로 보냅니다.
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(run),
    });
  } catch (e) {
    console.warn("[딸깍] 실행 결과 전송 실패", e);
  }
}

// ---------------- 녹화 ----------------
async function startRecording({ url, appTabId }) {
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  const prev = await session.get("recording");
  if (prev) await finishRecording(false);
  const tab = await chrome.tabs.create({ url, active: true });
  const rec = {
    tabId: tab.id,
    appTabId,
    startUrl: url,
    startedAt: new Date().toISOString(),
    steps: [{ id: rid("st"), type: "navigate", label: `${new URL(url).host} 열기`, value: url }],
  };
  await session.set("recording", rec);
  // 새 탭의 레코더가 상태 저장보다 먼저 물어봤다면 꺼진 채로 남으니, 저장한 뒤 한 번 더 켜 줍니다.
  chrome.tabs.sendMessage(tab.id, { type: "REC_ACTIVATE", count: rec.steps.length }).catch(() => {});
  await local.del("pendingRecording");
  chrome.action.setBadgeText({ text: "REC" });
  chrome.action.setBadgeBackgroundColor({ color: "#ef4444" });
  await broadcast({ type: "RECORDING_STARTED", tabId: tab.id, url, steps: rec.steps });
  return { tabId: tab.id };
}

function addStep(step) {
  return withRecLock(async () => {
    const rec = await session.get("recording");
    if (!rec) return;
    const last = rec.steps[rec.steps.length - 1];
    // 같은 입력란에 연속으로 입력하면 마지막 값만 남깁니다.
    if (last && last.type === "type" && step.type === "type" && last.selector === step.selector) {
      rec.steps[rec.steps.length - 1] = { ...step, id: last.id };
    } else {
      rec.steps.push(step);
    }
    await session.set("recording", rec);
    chrome.tabs.sendMessage(rec.tabId, { type: "REC_COUNT", count: rec.steps.length }).catch(() => {});
    await broadcast({ type: "RECORDING_STEP", count: rec.steps.length, step, steps: rec.steps });
  });
}

async function finishRecording(save) {
  return withRecLock(async () => {
    const rec = await session.get("recording");
    if (!rec) return null;
    await session.del("recording");
    chrome.action.setBadgeText({ text: "" });
    chrome.tabs.sendMessage(rec.tabId, { type: "REC_DEACTIVATE" }).catch(() => {});
    if (!save) {
      await broadcast({ type: "RECORDING_CANCELED" });
      return null;
    }
    const recording = { startUrl: rec.startUrl, startedAt: rec.startedAt, finishedAt: new Date().toISOString(), steps: rec.steps };
    await local.set("pendingRecording", recording);
    await broadcast({ type: "RECORDING_FINISHED", recording });
    // 녹화를 시작한 웹앱 탭으로 돌아갑니다.
    if (rec.appTabId) {
      try {
        const appTab = await chrome.tabs.update(rec.appTabId, { active: true });
        if (appTab) await chrome.windows.update(appTab.windowId, { focused: true });
      } catch {}
    }
    return recording;
  });
}

// 녹화 탭에서 주소창에 직접 URL 을 입력해 이동하면 '이동' 단계로 기록합니다.
chrome.webNavigation.onCommitted.addListener(async (d) => {
  if (d.frameId !== 0) return;
  const rec = await session.get("recording");
  if (!rec || rec.tabId !== d.tabId) return;
  if (["typed", "auto_bookmark", "generated"].includes(d.transitionType)) {
    await addStep({ id: rid("st"), type: "navigate", label: `${new URL(d.url).host} 열기`, value: d.url, pageUrl: d.url });
  }
});

// ---------------- 재생 ----------------
function waitForTabComplete(tabId, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, v) => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      fn(v);
    };
    const listener = (id, info) => {
      if (id === tabId && info.status === "complete") finish(resolve);
    };
    const timer = setTimeout(() => finish(reject, new Error("페이지 로딩 시간이 초과됐어요.")), timeoutMs);
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId).then((t) => t.status === "complete" && finish(resolve), (e) => finish(reject, e));
  });
}

async function execInTab(tabId, step) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["selector.js", "player.js"] });
  const [res] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (s) => window.__ddalkakPlayer.exec(s),
    args: [step],
  });
  return res && res.result;
}

const NAV_ERR = /removed|navigat|closed|No frame|back\/forward cache|Cannot access/i;
const running = new Map(); // macroId -> runId

/**
 * 매크로를 새 탭에서 실행합니다.
 * variables: { 이름: 값 } - 실행할 때 덮어쓸 변수 값
 */
async function runMacro(macro, variables = {}, trigger = "manual") {
  if (running.has(macro.id)) throw new Error("이미 실행 중인 매크로예요.");
  const run = { id: rid("run"), startedAt: new Date().toISOString(), status: "running" };
  running.set(macro.id, run.id);
  const vars = {};
  for (const v of macro.variables || []) vars[v.name] = v.defaultValue ?? "";
  Object.assign(vars, variables);

  const total = macro.steps.length;
  const progress = (extra) => broadcast({ type: "RUN_PROGRESS", macroId: macro.id, runId: run.id, total, trigger, ...extra });
  await markActiveRun(macro.id, run);
  await reportToApp(macro.id, run);
  await progress({ status: "running", stepIndex: -1 });

  let tabId;
  try {
    const tab = await chrome.tabs.create({ url: macro.targetUrl, active: true });
    tabId = tab.id;
    await waitForTabComplete(tabId);

    for (let i = 0; i < total; i++) {
      const raw = macro.steps[i];
      const step = { ...raw };
      if (step.variable && step.variable in vars) step.value = vars[step.variable];
      await progress({ status: "running", stepIndex: i, label: step.label });

      if (step.type === "navigate") {
        if (i === 0 && step.value === macro.targetUrl) continue;
        await chrome.tabs.update(tabId, { url: step.value });
        await sleep(300);
        await waitForTabComplete(tabId);
        continue;
      }

      let res;
      try {
        res = await execInTab(tabId, step);
      } catch (e) {
        // 클릭으로 페이지가 바뀌면 스크립트 연결이 끊기는데, 이건 정상입니다.
        if ((step.type === "click" || step.type === "press") && NAV_ERR.test(String(e.message))) res = { ok: true };
        else throw e;
      }
      if (!res) res = { ok: true }; // 페이지 이동 중에 결과가 사라진 경우
      if (!res.ok) {
        const err = new Error(res.error || "단계 실행 실패");
        err.stepIndex = i;
        throw err;
      }
      // 클릭 후 화면 전환/로딩을 잠깐 기다립니다.
      await sleep(step.type === "type" ? 100 : 500);
      const t = await chrome.tabs.get(tabId);
      if (t.status === "loading") await waitForTabComplete(tabId);
    }
    Object.assign(run, { status: "success", finishedAt: new Date().toISOString() });
  } catch (e) {
    Object.assign(run, {
      status: "failed",
      finishedAt: new Date().toISOString(),
      failedStep: typeof e.stepIndex === "number" ? e.stepIndex : undefined,
      message: String(e.message || e),
    });
  } finally {
    running.delete(macro.id);
    await markActiveRun(macro.id, null);
  }
  await progress({ status: run.status, stepIndex: run.failedStep ?? total, message: run.message });
  await reportToApp(macro.id, run);
  const history = (await local.get("runHistory")) || [];
  history.unshift({ macroId: macro.id, name: macro.name, trigger, ...run });
  await local.set("runHistory", history.slice(0, 50));
  return run;
}

// 실행 중에 크롬이 꺼지면 웹앱에 '실행 중'으로 계속 남으니, 다음에 크롬이 켜질 때 중단으로 알립니다.
// 매크로마다 키를 따로 써서, 여러 매크로가 동시에 돌아도 서로 덮어쓰지 않아요.
const ACTIVE_RUN = "activeRun:";
async function markActiveRun(macroId, run) {
  if (run) await local.set(ACTIVE_RUN + macroId, run);
  else await local.del(ACTIVE_RUN + macroId);
}

async function reportInterruptedRuns() {
  const all = await chrome.storage.local.get(null);
  const keys = Object.keys(all).filter((k) => k.startsWith(ACTIVE_RUN));
  await chrome.storage.local.remove(keys);
  for (const key of keys) {
    const macroId = key.slice(ACTIVE_RUN.length);
    const run = all[key];
    await reportToApp(macroId, {
      ...run,
      status: "failed",
      finishedAt: new Date().toISOString(),
      message: "크롬이 닫혀서 실행이 중간에 멈췄어요.",
    });
  }
}

// ---------------- 예약 실행 ----------------
/** 다음 실행 시각(ms)을 계산합니다. 없으면 null. */
function nextRunAt(schedule, now = Date.now()) {
  if (!schedule || !schedule.enabled) return null;
  const [h, m, s = 0] = schedule.time.split(":").map(Number);
  const at = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, s).getTime();
  if (schedule.kind === "once") {
    const [y, mo, d] = schedule.date.split("-").map(Number);
    const t = new Date(y, mo - 1, d, h, m, s).getTime();
    return t > now ? t : null;
  }
  const base = new Date(now);
  for (let add = 0; add <= 7; add++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
    const t = at(d);
    if (t <= now) continue;
    if (schedule.kind === "daily" || (schedule.weekdays || []).includes(d.getDay())) return t;
  }
  return null;
}

async function syncSchedules(items) {
  // items: [{ macro, variables }]
  const prev = (await local.get("scheduled")) || {};
  const map = {};
  for (const it of items || []) {
    if (!it || !it.macro || !it.macro.id) continue;
    // 빈 값으로는 덮어쓰지 않습니다. 비밀번호를 다시 넣지 않고 예약 시간만 바꿔도 저장된 비밀번호가 남아요.
    const variables = { ...(prev[it.macro.id]?.variables || {}) };
    for (const [k, v] of Object.entries(it.variables || {})) if (typeof v === "string" && v !== "") variables[k] = v;
    map[it.macro.id] = { macro: it.macro, variables };
  }
  await local.set("scheduled", map);
  await rescheduleAll();
  return { scheduled: await listAlarms() };
}

async function rescheduleAll() {
  const map = (await local.get("scheduled")) || {};
  const alarms = await chrome.alarms.getAll();
  for (const a of alarms) if (a.name.startsWith("macro:") && !map[a.name.slice(6)]) await chrome.alarms.clear(a.name);
  for (const [id, it] of Object.entries(map)) {
    const when = nextRunAt(it.macro.schedule);
    if (when) await chrome.alarms.create("macro:" + id, { when });
    else await chrome.alarms.clear("macro:" + id);
  }
}

async function listAlarms() {
  const alarms = await chrome.alarms.getAll();
  const map = (await local.get("scheduled")) || {};
  return alarms
    .filter((a) => a.name.startsWith("macro:"))
    .map((a) => {
      const id = a.name.slice(6);
      return { macroId: id, name: map[id]?.macro?.name || id, nextRunAt: new Date(a.scheduledTime).toISOString() };
    });
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith("macro:")) return;
  const id = alarm.name.slice(6);
  const map = (await local.get("scheduled")) || {};
  const it = map[id];
  if (!it) return;
  try {
    await runMacro(it.macro, it.variables || {}, "schedule");
  } catch (e) {
    console.warn("[딸깍] 예약 실행 실패", e);
  }
  if (it.macro.schedule && it.macro.schedule.kind === "once") {
    delete map[id];
    await local.set("scheduled", map);
  }
  await rescheduleAll();
});

chrome.runtime.onStartup.addListener(async () => {
  await reportInterruptedRuns();
  await rescheduleAll();
});
chrome.runtime.onInstalled.addListener(async () => {
  await rescheduleAll();
  await injectIntoOpenTabs();
});

// 설치 직후에는 이미 열려 있는 탭에 content script 가 없어서, 웹앱 탭이 새로고침 없이 확장을 알아보도록 직접 넣어 줍니다.
async function injectIntoOpenTabs() {
  const groups = chrome.runtime.getManifest().content_scripts || [];
  for (const g of groups) {
    let tabs = [];
    try {
      tabs = await chrome.tabs.query({ url: g.matches });
    } catch {
      continue;
    }
    for (const t of tabs) {
      chrome.scripting.executeScript({ target: { tabId: t.id }, files: g.js }).catch(() => {});
    }
  }
}

// ---------------- 메시지 처리 ----------------
async function handleBridge(req, sender) {
  const tabId = sender.tab && sender.tab.id;
  const origin = senderOrigin(sender);
  // 등록된 웹앱 주소가 아니면 어떤 명령도 따르지 않습니다 (아무 사이트나 매크로를 돌리지 못하게).
  if (!(await isAppOrigin(origin))) throw new Error("이 페이지는 매크로 딸깍 웹앱으로 등록되지 않았어요.");
  const payload = req.payload || {};
  switch (req.type) {
    case "HELLO":
    case "PING":
      await registerBridgeTab(tabId, origin);
      return {
        version: chrome.runtime.getManifest().version,
        recording: Boolean(await session.get("recording")),
        running: [...running.keys()],
      };
    case "START_RECORDING":
      return startRecording({ url: payload.url, appTabId: tabId });
    case "STOP_RECORDING":
      return finishRecording(true);
    case "CANCEL_RECORDING":
      return finishRecording(false);
    case "GET_RECORDING":
      return (await local.get("pendingRecording")) || null;
    case "CLEAR_RECORDING":
      await local.del("pendingRecording");
      return true;
    case "RUN_MACRO":
      // 실행은 오래 걸리니 기다리지 않고 바로 응답하고, 진행 상황은 이벤트로 보냅니다.
      if (running.has(payload.macro.id)) throw new Error("이미 실행 중인 매크로예요.");
      runMacro(payload.macro, payload.variables || {}, "manual").catch((e) => console.warn(e));
      return { started: true };
    case "SYNC_SCHEDULES":
      return syncSchedules(payload.items);
    case "GET_SCHEDULES":
      return { scheduled: await listAlarms() };
    case "GET_HISTORY":
      return (await local.get("runHistory")) || [];
    default:
      throw new Error("알 수 없는 요청: " + req.type);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;
  if (msg.type === "BRIDGE") {
    handleBridge(msg.request, sender).then(
      (data) => sendResponse({ ok: true, data }),
      (e) => sendResponse({ ok: false, error: String(e.message || e) }),
    );
    return true;
  }
  if (msg.type === "REC_HELLO") {
    session.get("recording").then((rec) => sendResponse(rec && rec.tabId === tabId ? { recording: true, count: rec.steps.length } : { recording: false }));
    return true;
  }
  if (msg.type === "REC_STEP") {
    session.get("recording").then((rec) => rec && rec.tabId === tabId && addStep(msg.step));
    return false;
  }
  if (msg.type === "REC_STOP") {
    finishRecording(true);
    return false;
  }
  if (msg.type === "REC_CANCEL") {
    finishRecording(false);
    return false;
  }
  if (msg.type === "POPUP_STATUS") {
    (async () => {
      const rec = await session.get("recording");
      sendResponse({ recording: rec ? { count: rec.steps.length, startUrl: rec.startUrl } : null, appOrigin: await local.get("appOrigin"), scheduled: await listAlarms(), history: ((await local.get("runHistory")) || []).slice(0, 5) });
    })();
    return true;
  }
  return false;
});

// 테스트에서 쓰려고 노출 (서비스워커 전역)
self.__ddalkak = { nextRunAt, runMacro, startRecording, finishRecording, syncSchedules, reportInterruptedRuns };
