// 모바일 앱이 WebView 에 넣는 스크립트(선택자 + 모바일 레코더 + 재생기)를 휴대폰 화면 흉내(터치)로 확인합니다.
// 앱이 쓰는 문자열(mobile/src/inject/page-scripts.ts)이 원본 파일과 같은지도 검사해요.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { startBookingSite } from "./fixtures/booking-site.mjs";

const { chromium, devices } = createRequire(import.meta.url)("playwright");

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const SELECTOR = read("extension/selector.js");
const PLAYER = read("extension/player.js");
const RECORDER = read("mobile/inject/recorder.js");

const generated = read("mobile/src/inject/page-scripts.ts");
for (const [name, src] of [["SELECTOR_JS", SELECTOR], ["PLAYER_JS", PLAYER], ["RECORDER_JS", RECORDER]]) {
  if (!generated.includes(`export const ${name} = ${JSON.stringify(src)};`)) {
    throw new Error(`page-scripts.ts 의 ${name} 가 원본과 달라요. cd mobile && npm run sync-inject`);
  }
}

const SHIM = `window.ReactNativeWebView = { postMessage: (s) => window.__rnPost(s) };`;
const site = await startBookingSite(4101);
const browser = await chromium.launch();
const ok = (cond, msg) => {
  if (!cond) throw new Error("실패: " + msg);
  console.log("✓", msg);
};

try {
  // ---- 녹화 ----
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  const messages = [];
  await ctx.exposeFunction("__rnPost", (s) => messages.push(JSON.parse(s)));
  await ctx.addInitScript(SHIM + "\n" + SELECTOR + "\n" + RECORDER);
  const page = await ctx.newPage();
  await page.goto(site.url + "/");
  await page.tap("text=수업 예약");
  await page.waitForURL(/classes/);
  // selectOption 은 isTrusted=false 라 기록되지 않아서, 사용자처럼 키보드로 고릅니다.
  await page.focus("#cls");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.tap('input[name="date"]');
  await page.keyboard.type("2026-12-03");
  await page.tap('input[name="who"]');
  await page.keyboard.type("범수");
  await page.tap("text=환불 규정 동의");
  // 앱의 '완료' 버튼 → flush
  await page.evaluate("window.__ddalkakFlush()");
  await page.waitForTimeout(200);
  const steps = messages.filter((m) => m.type === "REC_STEP").map((m) => m.step);
  console.log(steps.map((s, i) => `  ${i + 1}. ${s.type} ${s.label}`).join("\n"));
  ok(messages.some((m) => m.type === "REC_FLUSHED"), "완료 시 입력 중 값까지 보냄");
  ok(steps[0]?.type === "click" && steps[0].label.includes("수업 예약"), "탭이 클릭 단계로 기록됨 (페이지 이동 넘어서도 계속 녹화)");
  ok(steps.some((s) => s.type === "select" && s.value === "mat-19"), "목록 선택 기록");
  ok(steps.some((s) => s.type === "type" && s.value === "2026-12-03"), "날짜 입력 기록");
  ok(steps.some((s) => s.type === "type" && s.value === "범수"), "이름 입력 기록");
  ok(steps.filter((s) => s.label.includes("환불 규정 동의")).length === 1, "체크박스 label 탭이 한 번만 기록");
  // 예약하기 버튼은 다음 페이지로 넘어가니 마지막에 탭
  await page.tap("text=예약하기");
  await page.waitForURL(/book/);
  const all = messages.filter((m) => m.type === "REC_STEP").map((m) => m.step);
  ok(all.at(-1).label.includes("예약하기"), "예약하기 탭 기록");
  await ctx.close();

  // ---- 재생: 앱의 runner 와 같은 방식으로 단계마다 스크립트를 주입해 실행 ----
  const macro = {
    targetUrl: site.url + "/",
    steps: [{ type: "navigate", value: site.url + "/", label: "열기" }, ...all],
  };
  const pctx = await browser.newContext({ ...devices["iPhone 15"] });
  const p = await pctx.newPage();
  await p.goto(macro.targetUrl);
  for (let i = 0; i < macro.steps.length; i++) {
    const step = { ...macro.steps[i] };
    if (step.type === "navigate") {
      if (i === 0) continue;
      await p.goto(step.value);
      continue;
    }
    if (step.value === "범수") step.value = "딸깍"; // 변수 값을 바꿔 실행하는 경우
    let res;
    try {
      res = await p.evaluate(`${SELECTOR}\n${PLAYER}\nwindow.__ddalkakPlayer.exec(${JSON.stringify(step)})`);
    } catch (e) {
      if (/navigat|destroyed/i.test(String(e.message))) res = { ok: true, navigated: true };
      else throw e;
    }
    ok(res.ok, `재생 ${i + 1}단계: ${step.label}`);
    await p.waitForTimeout(step.type === "type" ? 100 : 500);
    await p.waitForLoadState("load");
  }
  ok((await p.textContent("#result"))?.includes("예약 완료: mat-19 / 2026-12-03 / 딸깍"), "모바일 화면에서 예약 완료까지 재생");
  ok(site.bookings.length === 2, "녹화 1번 + 재생 1번 예약됨");
  await pctx.close();
  console.log("\n모바일 주입 스크립트 테스트 통과");
} finally {
  await browser.close();
  site.server.close();
}
