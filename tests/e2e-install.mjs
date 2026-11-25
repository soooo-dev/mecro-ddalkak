// 확장 설치 흐름 테스트: 미설치 화면 → zip 받기 → 압축 푼 폴더로 크롬 실행 → 자동 연결 → 녹화 시작
// 실행: npm run build && node tests/e2e-install.mjs
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const APP = "http://localhost:3124";
const tmp = mkdtempSync(path.join(os.tmpdir(), "ddalkak-install-"));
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

let failed = false;
let browser, ctx;
try {
  // 1) 확장 없이: 설치 안내가 보이고 녹화 버튼은 꺼져 있음
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(APP + "/macros/new");
  await page.getByText("먼저 녹화 프로그램을 설치해 주세요").waitFor({ timeout: 10000 });
  await page.getByPlaceholder("https://booking.example.com").fill("https://example.com");
  assert.equal(await page.getByRole("button", { name: "녹화 시작" }).isDisabled(), true);
  log("미설치 안내 표시, 녹화 버튼 비활성 OK");

  // 2) zip 받기
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /확장 프로그램 받기/ }).click()]);
  const zipPath = path.join(tmp, download.suggestedFilename());
  await download.saveAs(zipPath);
  assert.equal(download.suggestedFilename(), "ddalkak-extension.zip");
  execFileSync("python3", ["-c", "import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", zipPath, tmp]);
  const extDir = path.join(tmp, "ddalkak-extension");
  const manifest = JSON.parse(readFileSync(path.join(extDir, "manifest.json"), "utf8"));
  const bridge = manifest.content_scripts.find((c) => c.js.includes("bridge.js"));
  assert.ok(bridge.matches.includes("http://localhost/*"));
  log("zip 받기/압축 풀기 OK, 파일:", execFileSync("ls", [extDir]).toString().trim().split("\n").join(", "));
  await browser.close();

  // 3) 압축 푼 폴더를 확장으로 로드한 크롬에서: 안내 없이 바로 녹화 가능
  ctx = await chromium.launchPersistentContext(path.join(tmp, "profile"), {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
  });
  const p2 = await ctx.newPage();
  await p2.goto(APP + "/macros/new");
  await p2.getByPlaceholder("https://booking.example.com").fill(APP + "/");
  await p2.getByRole("button", { name: "녹화 시작" }).waitFor();
  for (let i = 0; i < 20 && (await p2.getByRole("button", { name: "녹화 시작" }).isDisabled()); i++) await p2.waitForTimeout(250);
  assert.equal(await p2.getByRole("button", { name: "녹화 시작" }).isDisabled(), false);
  assert.equal(await p2.getByText("먼저 녹화 프로그램을 설치해 주세요").count(), 0);
  const [rec] = await Promise.all([ctx.waitForEvent("page"), p2.getByRole("button", { name: "녹화 시작" }).click()]);
  await rec.locator("#__ddalkak_overlay").waitFor({ timeout: 15000 });
  log("받은 확장으로 녹화 시작 OK");

  console.log("\n✅ 설치 흐름 테스트 통과");
} catch (e) {
  failed = true;
  console.error("\n❌ 실패:", e);
} finally {
  try {
    process.kill(-app.pid);
  } catch {}
  await Promise.race([Promise.all([ctx?.close(), browser?.close()]), new Promise((r) => setTimeout(r, 5000))]);
  process.exit(failed ? 1 : 0);
}
