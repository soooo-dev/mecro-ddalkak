// 보안·안정성 테스트: 접근 비밀번호, 다른 사이트 요청 차단, 확장이 등록된 웹앱만 믿는지,
// 예약 비밀번호 유지, 크롬이 꺼져 멈춘 실행 정리, 비밀번호 없이 배포했을 때 잠금.
// 실행: npm run build && node tests/e2e-security.mjs
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { startBookingSite } from "./fixtures/booking-site.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const APP = "http://localhost:3125";
const LOCKED = "http://localhost:3126";
const PASSWORD = "test-pw-1234";
const tmp = mkdtempSync(path.join(os.tmpdir(), "ddalkak-sec-"));
const log = (...a) => console.log("•", ...a);

function startApp(port, env) {
  return spawn("npx", ["next", "start", "-p", String(port)], {
    cwd: ROOT,
    env: { ...process.env, MACRO_DATA_FILE: path.join(tmp, `macros-${port}.json`), ...env },
    stdio: ["ignore", "pipe", "inherit"],
    detached: true,
  });
}
async function waitUp(url) {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(url + "/");
      return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("서버가 뜨지 않음: " + url);
}

const site = await startBookingSite(4110);
// 웹앱인 척하는 다른 사이트 (메타 태그까지 똑같이 담)
const fake = http
  .createServer((_q, r) => {
    r.setHeader("content-type", "text/html; charset=utf-8");
    r.end('<!doctype html><meta name="ddalkak-app" content="1"><title>fake</title><body>fake</body>');
  })
  .listen(4111);
const apps = [startApp(3125, { DDALKAK_PASSWORD: PASSWORD }), startApp(3126, { VERCEL: "1", DDALKAK_PASSWORD: "" })];
await Promise.all([waitUp(APP), waitUp(LOCKED)]);

// 웹앱에서 받은 zip 처럼, 이 웹앱 주소만 믿도록 설정한 확장 복사본
const extDir = path.join(tmp, "ext");
cpSync(path.join(ROOT, "extension"), extDir, { recursive: true });
writeFileSync(path.join(extDir, "app-origin.json"), JSON.stringify({ origins: [APP] }));

let failed = false;
let ctx;
try {
  // 1) 비밀번호: 로그인 전에는 API 401, 화면은 로그인으로
  assert.equal((await fetch(APP + "/api/macros")).status, 401);
  const redirect = await fetch(APP + "/macros", { redirect: "manual" });
  assert.equal(redirect.status, 307);
  assert.match(redirect.headers.get("location"), /\/login\?next=%2Fmacros/);
  assert.equal((await fetch(APP + "/")).status, 200, "첫 화면은 공개");
  log("로그인 전 차단 OK");

  const wrong = await fetch(APP + "/api/login", { method: "POST", body: JSON.stringify({ password: "nope" }) });
  assert.equal(wrong.status, 401);
  const ok = await fetch(APP + "/api/login", { method: "POST", body: JSON.stringify({ password: PASSWORD }) });
  assert.equal(ok.status, 200);
  const cookie = ok.headers.get("set-cookie").split(";")[0];
  assert.ok(!cookie.includes(PASSWORD), "쿠키에 비밀번호 원문이 들어가면 안 됨");
  const auth = { cookie };
  log("틀린 비밀번호 거부, 맞는 비밀번호 통과 OK");

  // 2) 다른 사이트에서 온 쓰기 요청 차단 + CORS 헤더 없음
  const body = JSON.stringify({ name: "t", targetUrl: site.url + "/", steps: [] });
  const evil = await fetch(APP + "/api/macros", { method: "POST", headers: { ...auth, origin: "https://evil.example" }, body });
  assert.equal(evil.status, 403);
  const list = await fetch(APP + "/api/macros", { headers: auth });
  assert.equal(list.status, 200);
  assert.equal(list.headers.get("access-control-allow-origin"), null);
  log("다른 사이트 요청 403, CORS 헤더 없음 OK");

  // 3) 확장: 등록된 웹앱만 명령 가능
  ctx = await chromium.launchPersistentContext(path.join(tmp, "profile"), {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
  });
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const bridgeCall = (page, type, payload) =>
    page.evaluate(
      ([type, payload]) =>
        new Promise((res) => {
          const id = "t" + Math.random();
          addEventListener("message", (e) => {
            if (e.data?.source === "ddalkak-ext" && e.data.id === id) res(e.data);
          });
          postMessage({ source: "ddalkak-app", id, type, payload }, location.origin);
          setTimeout(() => res({ timeout: true }), 3000);
        }),
      [type, payload],
    );
  const fakePage = await ctx.newPage();
  await fakePage.goto("http://localhost:4111/");
  await fakePage.waitForTimeout(500);
  for (const type of ["PING", "GET_HISTORY", "SYNC_SCHEDULES", "RUN_MACRO"]) {
    const r = await bridgeCall(fakePage, type, { items: [], macro: { id: "x", steps: [] } });
    assert.equal(r.ok, false, `${type} 는 거부돼야 함`);
    assert.match(r.error, /등록되지 않았/);
  }
  log("가짜 웹앱 페이지의 명령 거부 OK");

  // 웹앱에서 로그인 → 확장이 웹앱으로 인식
  const appPage = await ctx.newPage();
  await appPage.goto(APP + "/macros");
  await appPage.waitForURL(/\/login/);
  await appPage.getByLabel("비밀번호").fill(PASSWORD);
  await appPage.getByRole("button", { name: "들어가기" }).click();
  await appPage.waitForURL(/\/macros$/);
  const ping = await bridgeCall(appPage, "PING");
  assert.equal(ping.ok, true, "등록된 웹앱은 통과해야 함");
  log("로그인 화면 → 내 매크로, 확장 연결 OK");

  // 4) 확장이 보내는 실행 결과가 비밀번호 걸린 서버에 기록되는지 (로그인 쿠키 사용)
  const created = await (
    await fetch(APP + "/api/macros", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({
        name: "보안 테스트",
        targetUrl: site.url + "/",
        steps: [{ type: "click", label: "수업 예약", selector: 'text="수업 예약"' }],
        variables: [{ name: "비밀번호", label: "비밀번호", defaultValue: "", secret: true }],
      }),
    })
  ).json();
  const macro = created.macro;
  const run = await sw.evaluate((m) => self.__ddalkak.runMacro(m, {}, "manual"), macro);
  assert.equal(run.status, "success");
  const getMacro = async () => (await (await fetch(`${APP}/api/macros/${macro.id}`, { headers: auth })).json()).macro;
  assert.equal((await getMacro()).lastRun?.status, "success");
  log("확장 → 서버 실행 결과 기록 OK (로그인 쿠키)");

  // 5) 예약 비밀번호: 빈 값으로 다시 저장해도 유지
  const stored = async () =>
    sw.evaluate(async (id) => (await chrome.storage.local.get("scheduled")).scheduled?.[id]?.variables, macro.id);
  const sched = { ...macro, schedule: { enabled: true, kind: "daily", time: "23:59" } };
  await sw.evaluate((m) => self.__ddalkak.syncSchedules([{ macro: m, variables: { 비밀번호: "secret123" } }]), sched);
  await sw.evaluate((m) => self.__ddalkak.syncSchedules([{ macro: m, variables: { 비밀번호: "" } }]), sched);
  assert.deepEqual(await stored(), { 비밀번호: "secret123" });
  await sw.evaluate((m) => self.__ddalkak.syncSchedules([{ macro: m, variables: { 비밀번호: "new-pw" } }]), sched);
  assert.deepEqual(await stored(), { 비밀번호: "new-pw" }, "새 값을 넣으면 바뀌어야 함");
  await sw.evaluate(() => self.__ddalkak.syncSchedules([]));
  log("예약 비밀번호 유지/변경 OK");

  // 6) 실행 중 크롬이 꺼진 경우: 다음 시작 때 중단으로 기록
  await sw.evaluate(
    (id) => chrome.storage.local.set({ ["activeRun:" + id]: { id: "run_x", startedAt: new Date().toISOString(), status: "running" } }),
    macro.id,
  );
  await sw.evaluate(() => self.__ddalkak.reportInterruptedRuns());
  const after = await getMacro();
  assert.equal(after.lastRun.status, "failed");
  assert.match(after.lastRun.message, /크롬이 닫혀서/);
  const left = await sw.evaluate(async () => Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith("activeRun:")));
  assert.deepEqual(left, []);
  log("멈춘 실행 정리 OK");

  // 7) 비밀번호 없이 배포(Vercel)하면 잠금
  assert.equal((await fetch(LOCKED + "/api/macros")).status, 503);
  const lockedPage = await ctx.newPage();
  await lockedPage.goto(LOCKED + "/macros");
  await lockedPage.getByText("접근 비밀번호를 먼저 정해 주세요").waitFor();
  log("비밀번호 없는 배포 잠금 OK");

  console.log("\n✅ 보안 테스트 통과");
} catch (e) {
  failed = true;
  console.error("\n❌ 실패:", e);
} finally {
  for (const a of apps) {
    try {
      process.kill(-a.pid);
    } catch {}
  }
  await Promise.race([ctx?.close(), new Promise((r) => setTimeout(r, 5000))]);
  site.server.close();
  fake.close();
  process.exit(failed ? 1 : 0);
}
