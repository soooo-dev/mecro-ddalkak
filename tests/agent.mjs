// 휴대폰 도우미(agent/) 테스트: 가짜 휴대폰으로 녹화 → 재생 → 예약, 로컬 서버 보안까지 확인합니다.
// 실제 휴대폰 없이 돌아요 (몇 초).
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";
import { parseDevices, parseTouchRange, parseWmSize } from "../agent/lib/adb.mjs";
import { createGestureParser } from "../agent/lib/gestures.mjs";
import { candidates, clickableAt, parseTree, queryAll } from "../agent/lib/ui-tree.mjs";
import { createRecorder } from "../agent/lib/recorder.mjs";
import { runAppMacro } from "../agent/lib/player.mjs";
import { nextRunAt } from "../agent/lib/schedule.mjs";
import { createAgentServer } from "../agent/lib/server.mjs";
import { createFakePhone } from "./fixtures/fake-phone.mjs";

const ok = (msg) => console.log("✓", msg);

// ---- adb 출력 읽기 ----
assert.deepEqual(parseDevices("List of devices attached\nR3CN80ABC device usb:1-1 product:x model:SM_S918N device:dm3q transport_id:1\nemulator-5554 unauthorized\n\n"), [
  { serial: "R3CN80ABC", state: "device", model: "SM S918N" },
  { serial: "emulator-5554", state: "unauthorized", model: "emulator-5554" },
]);
assert.deepEqual(parseWmSize("Physical size: 1080x2340\nOverride size: 720x1560\n"), { width: 720, height: 1560 });
const range = parseTouchRange(`add device 1: /dev/input/event5
  name:     "gpio-keys"
  events:
    KEY (0001): KEY_VOLUMEDOWN
add device 2: /dev/input/event2
  name:     "sec_touchscreen"
  events:
    ABS (0003): ABS_MT_SLOT           : value 0, min 0, max 9, fuzz 0, flat 0, resolution 0
                ABS_MT_POSITION_X     : value 0, min 0, max 4095, fuzz 0, flat 0, resolution 0
                ABS_MT_POSITION_Y     : value 0, min 0, max 4095, fuzz 0, flat 0, resolution 0
`);
assert.deepEqual(range, { path: "/dev/input/event2", minX: 0, maxX: 4095, minY: 0, maxY: 4095 });
ok("adb 출력(기기 목록, 화면 크기, 터치 범위) 읽기");

// ---- 손가락 동작 구분 ----
{
  const got = [];
  const feed = createGestureParser({ range, onGesture: (g) => got.push(g) });
  const L = (t, type, code, v, dev = "/dev/input/event2") => feed(`[ ${t.toFixed(6)}] ${dev}: ${type} ${code} ${v}`);
  L(1.0, "EV_ABS", "ABS_MT_TRACKING_ID", "00000001");
  L(1.0, "EV_ABS", "ABS_MT_POSITION_X", "00000800");
  L(1.0, "EV_ABS", "ABS_MT_POSITION_Y", "00000400");
  L(1.0, "EV_SYN", "SYN_REPORT", "00000000");
  L(1.1, "EV_ABS", "ABS_MT_TRACKING_ID", "ffffffff");
  L(1.1, "EV_SYN", "SYN_REPORT", "00000000");
  L(2.0, "EV_ABS", "ABS_MT_TRACKING_ID", "00000002");
  L(2.0, "EV_ABS", "ABS_MT_POSITION_Y", "00000c00");
  L(2.0, "EV_SYN", "SYN_REPORT", "00000000");
  L(2.2, "EV_ABS", "ABS_MT_POSITION_Y", "00000400");
  L(2.2, "EV_SYN", "SYN_REPORT", "00000000");
  L(2.3, "EV_ABS", "ABS_MT_TRACKING_ID", "ffffffff");
  L(2.3, "EV_SYN", "SYN_REPORT", "00000000");
  L(3.0, "EV_ABS", "ABS_MT_TRACKING_ID", "00000003");
  L(3.0, "EV_SYN", "SYN_REPORT", "00000000");
  L(3.9, "EV_ABS", "ABS_MT_TRACKING_ID", "ffffffff");
  L(3.9, "EV_SYN", "SYN_REPORT", "00000000");
  L(4.0, "EV_KEY", "KEY_BACK", "UP", "/dev/input/event5");
  assert.deepEqual(got.map((g) => g.kind), ["tap", "swipe", "longpress", "back"]);
  assert.ok(Math.abs(got[0].start.x - 0.5) < 0.01 && Math.abs(got[0].start.y - 0.25) < 0.01);
  ok("탭 / 밀기 / 길게 누르기 / 뒤로 가기 구분");
}

// ---- 화면 트리 ----
{
  const phone = createFakePhone();
  await phone.device.launchApp(phone.PKG);
  const nodes = parseTree(await phone.device.dumpUi());
  const { target } = clickableAt(nodes, 500, 820);
  assert.equal(target.text, "로그인");
  assert.deepEqual(candidates(target, nodes)[0], "id=kr.example.gym:id/login&&text=로그인");
  assert.equal(queryAll(nodes, "text=로그인").length, 1);
  ok("화면 트리에서 누른 요소와 선택자 찾기");
}

// ---- 녹화 ----
const phone = createFakePhone();
const live = [];
const recorder = createRecorder(phone.device, { pkg: phone.PKG, onStep: (s) => live.push(s), refreshMs: 50 });
await recorder.start();
const u = phone.user;
await u.tap(540, 460); // 이름 칸
await u.type("bumsoo");
await u.tap(540, 620); // 비밀번호 칸
await u.type("secret1");
await u.tap(540, 820); // 로그인
await u.tap(980, 260); // 그림 버튼 (글자/id 없음)
await u.swipe(540, 1800, 540, 900); // 목록 내리기
await u.tap(540, 720); // 매트 19:00
await u.tap(540, 1870); // 예약하기
const steps = await recorder.stop();
console.log(steps.map((s, i) => `  ${i + 1}. ${s.type} ${s.label}${s.selector ? `  [${s.selector}]` : ""}`).join("\n"));
assert.equal(phone.app.bookings.length, 1, "녹화하면서 한 번 예약됨");
assert.equal(steps[0].type, "launch");
assert.equal(steps[0].value, phone.PKG);
const typed = steps.filter((s) => s.type === "type");
assert.equal(typed.length, 2, "입력 두 번");
assert.equal(typed[0].value, "bumsoo");
assert.equal(typed[0].selector, "id=kr.example.gym:id/name");
assert.equal(typed[1].variable, "비밀번호");
assert.equal(typed[1].value, "");
assert.ok(!steps.some((s) => s.type === "tap" && s.label.includes("name")), "입력란 탭은 따로 기록하지 않음");
const login = steps.find((s) => s.label.includes("로그인") && s.type === "tap");
assert.ok(login?.selector.includes("id=kr.example.gym:id/login"));
const iconTap = steps.find((s) => s.type === "tap" && !s.selector);
assert.ok(iconTap?.point && iconTap.label.startsWith("화면"), "글자 없는 버튼은 위치로 기록");
assert.ok(steps.some((s) => s.type === "swipe" && s.label.includes("위로")));
assert.ok(steps.some((s) => s.type === "tap" && s.selector === "text=매트 19:00"));
assert.ok(steps.some((s) => s.selector?.includes("btn_book")));
assert.equal(live.length, steps.length, "녹화 중 단계가 실시간으로 나감");
ok(`녹화: ${steps.length}단계 (앱 열기, 입력, 비밀번호 변수, 탭, 위치 탭, 밀기)`);

// ---- 재생 (새 휴대폰에서) ----
const macro = { id: "mc_test", name: "헬스장 매트", platform: "android", targetUrl: `android-app://${phone.PKG}`, steps, variables: [{ name: "비밀번호", label: "비밀번호", defaultValue: "", secret: true }] };
{
  const p2 = createFakePhone();
  const progress = [];
  const run = await runAppMacro(p2.device, macro, { 비밀번호: "secret1" }, { onProgress: (p) => progress.push(p), settleMs: 10 });
  assert.equal(run.status, "success", run.message);
  assert.deepEqual(p2.app.bookings, [{ who: "bumsoo", cls: "매트 19:00" }]);
  assert.equal(p2.app.favorite, 1, "위치 탭도 재생됨");
  assert.equal(progress.at(-1).status, "success");
  ok("재생: 다른 휴대폰에서 예약 완료까지");
}
{
  const p3 = createFakePhone();
  const run = await runAppMacro(p3.device, macro, { 비밀번호: "wrong" }, { settleMs: 10, timeoutMs: 600 });
  assert.equal(run.status, "failed");
  assert.equal(macro.steps[run.failedStep].type, "tap");
  assert.match(run.message, /찾지 못했어요/);
  ok(`재생 실패 보고: ${run.failedStep + 1}단계 '${macro.steps[run.failedStep].label}'`);
}

// ---- 예약 시각 ----
{
  const now = new Date(2026, 10, 25, 8, 0).getTime(); // 수요일 08:00
  assert.equal(new Date(nextRunAt({ enabled: true, kind: "daily", time: "09:00" }, now)).getHours(), 9);
  const wk = new Date(nextRunAt({ enabled: true, kind: "weekly", time: "07:00", weekdays: [1] }, now));
  assert.equal(wk.getDay(), 1);
  assert.equal(nextRunAt({ enabled: true, kind: "once", time: "07:00", date: "2026-11-25" }, now), null);
  ok("예약 시각 계산");
}

// ---- 로컬 서버 ----
{
  const p4 = createFakePhone();
  const reports = [];
  const http = await import("node:http");
  const app = http.createServer(async (req, res) => {
    let b = "";
    for await (const c of req) b += c;
    reports.push({ url: req.url, body: JSON.parse(b) });
    res.end("{}");
  });
  await new Promise((r) => app.listen(4199, r));
  const APP = "http://localhost:4199";
  const { server, scheduler } = createAgentServer({
    appOrigins: ["https://mecro-ddalkak.vercel.app"],
    makeDevice: () => p4.device,
    devices: async () => [{ serial: "FAKE01", state: "device", model: "Fake" }],
    packages: async () => [p4.PKG],
    scheduleFile: path.join(mkdtempSync(path.join(os.tmpdir(), "ddalkak-agent-")), "s.json"),
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, body, origin = APP) => {
    const res = await fetch(base + p, { method, headers: { "Content-Type": "application/json", Origin: origin }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, cors: res.headers.get("access-control-allow-origin"), json: await res.json().catch(() => null) };
  };
  const evil = await call("POST", "/run", { macro }, "https://evil.example.com");
  assert.equal(evil.status, 403, "다른 사이트에서 온 요청은 막음");
  const st = await call("GET", "/status");
  assert.equal(st.cors, APP);
  assert.equal(st.json.data.devices[0].serial, "FAKE01");
  const pre = await fetch(base + "/run", { method: "OPTIONS", headers: { Origin: "https://mecro-ddalkak.vercel.app", "Access-Control-Request-Private-Network": "true" } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-private-network"), "true");
  ok("로컬 서버: 허용한 웹앱만 접근, 사설망 접근 허용 헤더");

  const r = await call("POST", "/run", { macro, variables: { 비밀번호: "secret1" } });
  assert.equal(r.json.ok, true, r.json.error);
  let prog;
  for (let i = 0; i < 200; i++) {
    prog = (await call("GET", `/run?macroId=${macro.id}`)).json.data;
    if (prog && prog.status !== "running") break;
    await new Promise((x) => setTimeout(x, 100));
  }
  assert.equal(prog.status, "success", prog.message);
  await new Promise((x) => setTimeout(x, 100));
  assert.deepEqual(reports.map((x) => x.body.status), ["running", "success"], "실행 결과를 웹앱에 보고");
  assert.equal(reports[0].url, `/api/macros/${macro.id}/runs`);
  ok("로컬 서버: 실행 → 진행 상황 → 웹앱에 결과 보고");

  const sched = await call("POST", "/schedules", { items: [{ macro: { ...macro, schedule: { enabled: true, kind: "daily", time: "09:00" } }, variables: { 비밀번호: "secret1" } }, { macro: { id: "web1", name: "웹", steps: [], schedule: { enabled: true, kind: "daily", time: "09:00" } } }] });
  assert.equal(sched.json.data.scheduled.length, 1, "앱 매크로만 예약");
  ok("로컬 서버: 예약 등록 (웹 매크로는 제외)");
  scheduler.stop();
  server.close();
  app.close();
}

console.log("\n휴대폰 도우미 테스트 통과");
