// 휴대폰 앱 매크로 전체 흐름: 웹앱 화면 → 휴대폰 도우미(가짜 휴대폰) → 녹화 → 저장 → 실행 → 결과 표시.
// 먼저 `next build` 가 돼 있어야 해요 (npm run test:e2e 가 해 줌). 실제 휴대폰은 필요 없어요.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { createAgentServer } from "../agent/lib/server.mjs";
import { createFakePhone } from "./fixtures/fake-phone.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const APP = "http://localhost:3124";
const tmp = mkdtempSync(path.join(os.tmpdir(), "ddalkak-app-"));
const SHOTS = process.env.SHOTS_DIR;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log("•", ...a);

const app = spawn("npx", ["next", "start", "-p", "3124"], {
  cwd: ROOT,
  env: { ...process.env, MACRO_DATA_FILE: path.join(tmp, "macros.json") },
  stdio: ["ignore", "pipe", "inherit"],
  detached: true,
});
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(APP + "/api/macros")).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const shot = async (name) => SHOTS && page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true });
let agentServer;
let failed = false;
try {
  // 1) 도우미가 꺼져 있으면 준비 안내
  await page.goto(APP + "/macros/new?type=app&via=pc");
  await page.getByText("PC에서 휴대폰 도우미를 켜 주세요").waitFor();
  assert.ok(await page.getByRole("link", { name: /휴대폰 도우미 받기/ }).isVisible());
  await shot("app-1-setup");
  const zip = await fetch(APP + "/api/agent");
  assert.equal(zip.headers.get("content-type"), "application/zip");
  assert.ok((await zip.arrayBuffer()).byteLength > 5000);
  log("도우미 없음 → 설치 안내, zip 받기 OK");

  // 2) 도우미 켜기 (가짜 휴대폰). 화면이 새로고침 없이 알아봐야 해요.
  const phone = createFakePhone();
  const { server, scheduler } = createAgentServer({
    makeDevice: () => phone.device,
    devices: async () => [{ serial: "FAKE01", state: "device", model: "Galaxy Test" }],
    packages: async () => ["com.other.app", phone.PKG],
    scheduleFile: path.join(tmp, "schedules.json"),
  });
  agentServer = { server, scheduler };
  await new Promise((r) => server.listen(17345, "127.0.0.1", r));
  await page.getByText("어떤 앱을 녹화할까요?").waitFor({ timeout: 10000 });
  await page.getByPlaceholder(/찾기/).fill("gym");
  await page.getByLabel(phone.PKG).check();
  await page.getByLabel("매크로 이름").first().fill("아침 PT 예약");
  await shot("app-2-pick");
  await page.getByRole("button", { name: "녹화 시작" }).click();
  await page.getByRole("heading", { name: "녹화 중" }).waitFor();
  log("도우미 연결 → 앱 선택 → 녹화 시작");

  // 3) 휴대폰에서 사람이 조작
  const u = phone.user;
  await u.tap(540, 460);
  await u.type("bumsoo");
  await u.tap(540, 620);
  await u.type("secret1");
  await u.tap(540, 820);
  await u.tap(540, 500); // 리포머 07:00
  await u.tap(540, 1870); // 예약하기
  await page.getByText("'예약하기' 누르기").waitFor({ timeout: 10000 });
  await shot("app-3-recording");
  await page.getByRole("button", { name: "녹화 끝내기" }).click();
  await page.getByRole("heading", { name: "녹화된 단계를 확인하세요" }).waitFor();
  await shot("app-4-review");
  await page.getByRole("button", { name: "매크로 저장" }).click();
  await page.getByText("앱 매크로를 만들었어요").waitFor();
  const list = await (await fetch(APP + "/api/macros")).json();
  const saved = list.macros[0];
  assert.equal(saved.platform, "android");
  assert.equal(saved.targetUrl, `android-app://${phone.PKG}`);
  assert.ok(saved.variables.some((v) => v.secret && v.name === "비밀번호"));
  log("녹화 → 저장", saved.steps.map((s) => s.type).join(","));

  // 4) 상세 화면에서 실행 (새 휴대폰 상태)
  const p2 = createFakePhone();
  Object.assign(phone.device, p2.device); // 같은 도우미, 처음 상태의 휴대폰
  await page.goto(APP + `/macros/${saved.id}`);
  await page.getByText("휴대폰 앱 ·").waitFor();
  assert.equal(await page.getByRole("button", { name: /내보내기|스크립트/ }).count(), 0, "앱 매크로는 내보내기 없음");
  await page.getByLabel("비밀번호").fill("secret1");
  await page.getByRole("button", { name: "지금 실행" }).click();
  await page.getByText("마지막 실행 성공").waitFor({ timeout: 30000 });
  assert.deepEqual(p2.app.bookings, [{ who: "bumsoo", cls: "리포머 07:00" }]);
  await shot("app-5-run");
  const after = await (await fetch(APP + `/api/macros/${saved.id}`)).json();
  assert.equal(after.macro.lastRun.status, "success");
  log("상세 → 실행 → 휴대폰에서 예약 완료, 결과 기록");

  // 5) 예약 걸기 → 도우미에 등록
  await page.getByRole("switch", { name: "예약 실행" }).click();
  await page.getByRole("button", { name: "매일", exact: true }).click();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await page.getByText(/다음 실행:/).waitFor({ timeout: 10000 });
  assert.equal(scheduler.list().length, 1);
  log("예약 저장 → 도우미에 예약 등록");

  console.log("\n앱 매크로 e2e 통과");
} catch (e) {
  failed = true;
  console.error(e);
  await shot("app-failed");
} finally {
  await browser.close();
  agentServer?.scheduler.stop();
  agentServer?.server.close();
  try {
    process.kill(-app.pid);
  } catch {}
  process.exit(failed ? 1 : 0);
}
