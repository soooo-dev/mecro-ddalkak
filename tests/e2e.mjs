// 끝-끝 테스트: 확장 프로그램을 띄운 Chromium 에서 녹화 → 저장 → 실행 → 예약 실행 → 스크립트 내보내기.
// 실행: npm run build && node tests/e2e.mjs
import { createRequire } from "node:module";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { startBookingSite } from "./fixtures/booking-site.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const APP = "http://localhost:3123";
const tmp = mkdtempSync(path.join(os.tmpdir(), "ddalkak-"));
const log = (...a) => console.log("•", ...a);

const site = await startBookingSite(4100);
const app = spawn("npx", ["next", "start", "-p", "3123"], {
  cwd: ROOT,
  env: { ...process.env, MACRO_DATA_FILE: path.join(tmp, "macros.json") },
  stdio: ["ignore", "pipe", "inherit"],
  detached: true, // 끝날 때 next 서버까지 프로세스 그룹째 종료
});
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(APP + "/api/macros")).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const ext = path.join(ROOT, "extension");
const ctx = await chromium.launchPersistentContext(path.join(tmp, "profile"), {
  channel: "chromium",
  headless: true,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
let failed = false;
try {
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  log("확장 로드됨", sw.url());

  // 0) 예약 시각 계산 단위 테스트
  const next = await sw.evaluate(() => {
    const base = new Date(2026, 10, 25, 8, 0, 0).getTime(); // 2026-11-25 (수) 08:00
    const f = self.__ddalkak.nextRunAt;
    return {
      dailyLater: f({ enabled: true, kind: "daily", time: "09:30" }, base),
      dailyPassed: f({ enabled: true, kind: "daily", time: "07:00" }, base),
      weeklyMon: f({ enabled: true, kind: "weekly", time: "07:00", weekdays: [1] }, base),
      oncePast: f({ enabled: true, kind: "once", time: "07:00", date: "2026-11-25" }, base),
      off: f({ enabled: false, kind: "daily", time: "09:00" }, base),
    };
  });
  assert.equal(new Date(next.dailyLater).toString(), new Date(2026, 10, 25, 9, 30).toString());
  assert.equal(new Date(next.dailyPassed).toString(), new Date(2026, 10, 26, 7, 0).toString());
  assert.equal(new Date(next.weeklyMon).toString(), new Date(2026, 10, 30, 7, 0).toString());
  assert.equal(next.oncePast, null);
  assert.equal(next.off, null);
  log("예약 시각 계산 OK");

  // 1) 녹화
  const appPage = await ctx.newPage();
  await appPage.goto(APP + "/macros/new");
  await appPage.getByPlaceholder(/https:\/\//).fill(site.url + "/");
  const [rec] = await Promise.all([ctx.waitForEvent("page"), appPage.getByRole("button", { name: "녹화 시작" }).click()]);
  await rec.waitForLoadState();
  // 사용자처럼 '녹화 중' 표시가 뜬 뒤에 누릅니다.
  await rec.locator("#__ddalkak_overlay").waitFor();
  await rec.getByRole("link", { name: "수업 예약" }).click();
  await rec.waitForURL(/classes/);
  await rec.locator("#__ddalkak_overlay").waitFor();
  // 실제 사용자처럼 키보드로 고릅니다 (selectOption 은 isTrusted=false 이벤트라 기록 안 됨).
  await rec.focus("#cls");
  await rec.keyboard.press("ArrowDown");
  assert.equal(await rec.inputValue("#cls"), "reformer-7");
  await rec.getByPlaceholder("YYYY-MM-DD").click();
  await rec.getByPlaceholder("YYYY-MM-DD").pressSequentially("2026-12-01");
  await rec.getByPlaceholder("예약자 이름").fill("범수");
  await rec.getByText("환불 규정 동의").click();
  await rec.waitForTimeout(300);
  await rec.getByRole("button", { name: "예약하기" }).click();
  await rec.waitForURL(/book/);
  await rec.locator("#__ddalkak_overlay").waitFor();
  assert.match(await rec.locator("#result").innerText(), /예약 완료: reformer-7 \/ 2026-12-01 \/ 범수/);
  await rec.locator("#__ddalkak_overlay").getByRole("button", { name: "완료" }).click();
  log("녹화 완료, 기록된 예약", site.bookings.length);

  // 2) 검토 & 저장
  await appPage.getByRole("button", { name: "매크로 저장" }).waitFor({ timeout: 10000 });
  const labels = await appPage.getByLabel(/단계 이름$/).evaluateAll((els) => els.map((e) => e.value));
  log("기록된 단계:", labels);
  assert.deepEqual(labels.length, 7, "7단계여야 함: 열기, 링크, 선택, 날짜, 이름, 동의, 예약하기");
  // 날짜 입력(4단계)을 변수로 지정. 값이 있는 단계: 열기, 선택, 날짜, 이름 → 세 번째
  await appPage.getByTitle("변수로 지정").nth(2).click();
  await appPage.getByLabel("변수 이름").fill("날짜");
  await appPage.getByLabel("매크로 이름").fill("리포머 예약");
  await appPage.getByRole("button", { name: "매크로 저장" }).click();
  await appPage.getByRole("link", { name: "예약 실행 설정하기" }).click();
  await appPage.waitForURL(/\/macros\/mc_/);
  const macroId = appPage.url().split("/").pop();
  const getMacro = async () => (await (await fetch(`${APP}/api/macros/${macroId}`)).json()).macro;
  const saved = await getMacro();
  const dateStep = saved.steps.find((s) => s.variable);
  assert.equal(dateStep?.value, "2026-12-01");
  assert.deepEqual(saved.variables.map((v) => v.label), ["날짜"]);
  log("저장됨", macroId, saved.steps.map((s) => `${s.type}:${s.selector}`));

  // 3) 실행 (변수 값 바꿔서)
  site.bookings.length = 0;
  await appPage.locator(`#var-${dateStep.variable}`).fill("2026-12-08");
  const [runTab] = await Promise.all([ctx.waitForEvent("page"), appPage.getByRole("button", { name: "지금 실행" }).click()]);
  await appPage.getByText("마지막 실행 성공").waitFor({ timeout: 30000 });
  assert.match(await runTab.locator("#result").innerText(), /예약 완료: reformer-7 \/ 2026-12-08 \/ 범수/);
  let afterRun;
  for (let i = 0; i < 20 && afterRun?.lastRun?.status !== "success"; i++) {
    afterRun = await getMacro();
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.equal(afterRun.lastRun.status, "success");
  log("실행 성공, 결과 기록됨");
  await runTab.close();

  // 4) 실패 보고: 선택자가 깨진 단계
  const broken = structuredClone(afterRun);
  broken.steps[2] = { ...broken.steps[2], selector: "#nope", fallbackSelectors: [] };
  await sw.evaluate((m) => self.__ddalkak.runMacro(m, {}, "manual"), broken).then((r) => {
    assert.equal(r.status, "failed");
    assert.equal(r.failedStep, 2);
  });
  log("실패 단계 보고 OK");
  for (const p of ctx.pages()) if (p !== appPage) await p.close();

  // 5) 예약 실행: 다음 분 정각 (10~70초 뒤) 한 번
  site.bookings.length = 0;
  await appPage.reload();
  const at = new Date(Math.floor((Date.now() + 70000) / 60000) * 60000);
  const pad = (n) => String(n).padStart(2, "0");
  await appPage.getByRole("switch", { name: "예약 실행" }).click();
  await appPage.getByRole("button", { name: "한 번", exact: true }).click();
  await appPage.locator('input[type="date"]').fill(`${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`);
  await appPage.locator('input[type="time"]').fill(`${pad(at.getHours())}:${pad(at.getMinutes())}`);
  await appPage.getByRole("button", { name: "저장", exact: true }).click();
  await appPage.getByText("다음 실행").waitFor();
  log("예약됨:", await appPage.getByText("다음 실행").innerText());
  const deadline = Date.now() + 100000;
  while (site.bookings.length === 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 1000));
  assert.equal(site.bookings.length, 1, "예약 시간에 실행되어야 함");
  log("예약 실행 OK", site.bookings[0]);

  // 6) Playwright 스크립트 내보내기 → 실제로 실행
  site.bookings.length = 0;
  const script = await (await fetch(`${APP}/api/macros/${macroId}/script`)).text();
  const file = path.join(tmp, "macro.mjs");
  writeFileSync(file, script);
  // 내보낸 스크립트가 import "playwright" 를 찾도록 설치된 패키지를 연결
  symlinkSync(path.resolve(path.dirname(require.resolve("playwright/package.json")), ".."), path.join(tmp, "node_modules"));
  // 예약 사이트가 같은 프로세스에서 돌기 때문에 비동기로 실행해야 합니다.
  const out = await promisify(execFile)("node", [file], { cwd: tmp, env: { ...process.env, HEADLESS: "1" } });
  log(out.stdout.trim());
  assert.equal(site.bookings.length, 1);
  log("내보낸 스크립트 실행 OK", site.bookings[0]);

  console.log("\n✅ 모든 테스트 통과");
} catch (e) {
  failed = true;
  console.error("\n❌ 실패:", e);
  for (const p of ctx.pages()) await p.screenshot({ path: path.join(tmp, `fail-${Math.random().toString(36).slice(2, 6)}.png`) }).catch(() => {});
  console.error("스크린샷:", tmp);
} finally {
  try {
    process.kill(-app.pid);
  } catch {}
  await Promise.race([ctx.close(), new Promise((r) => setTimeout(r, 5000))]);
  site.server.close();
  process.exit(failed ? 1 : 0);
}
