import type { Macro, Step } from "../types";

const q = (s: string) => JSON.stringify(s);

function valueExpr(step: Step): string {
  if (step.variable) return `vars[${q(step.variable)}]`;
  return q(step.value ?? "");
}

function stepCode(step: Step, i: number): string {
  const sels = [step.selector, ...(step.fallbackSelectors ?? [])].filter(Boolean) as string[];
  const loc = `await find(page, ${JSON.stringify(sels)})`;
  const head = `  // ${i + 1}. ${step.label.replace(/\n/g, " ")}\n`;
  switch (step.type) {
    case "navigate":
      return `${head}  await page.goto(${q(step.value ?? "")});\n`;
    case "click":
      return `${head}  await (${loc}).click();\n`;
    case "type":
      return `${head}  await (${loc}).fill(${valueExpr(step)});\n`;
    case "select":
      return `${head}  await (${loc}).selectOption(${valueExpr(step)});\n`;
    case "press":
      return sels.length
        ? `${head}  await (${loc}).press(${q(step.value || "Enter")});\n`
        : `${head}  await page.keyboard.press(${q(step.value || "Enter")});\n`;
    case "wait":
      return `${head}  await page.waitForTimeout(${step.waitMs ?? 1000});\n`;
    default:
      // 앱 매크로 단계는 브라우저 스크립트로 옮길 수 없어요.
      return `${head}  // (앱 매크로 단계라 건너뜀)\n`;
  }
}

/**
 * 매크로를 단독 실행 가능한 Playwright 스크립트(.mjs)로 바꿉니다.
 * 로그인 상태를 유지하려고 영구 프로필(./.ddalkak-profile)을 씁니다.
 */
export function toPlaywrightScript(macro: Macro): string {
  const varLines = macro.variables
    .map((v) => `  ${q(v.name)}: process.env[${q(`DDALKAK_${v.name.toUpperCase()}`)}] ?? ${q(v.secret ? "" : v.defaultValue)},`)
    .join("\n");
  return `// 매크로 딸깍에서 내보낸 스크립트: ${macro.name}
// 실행 방법:
//   npm i playwright && npx playwright install chromium
//   node ${`macro-${macro.id}.mjs`}
// 처음 실행할 때 열리는 브라우저에서 로그인해 두면 다음부터는 로그인 상태가 유지돼요.
import { chromium } from "playwright";

const vars = {
${varLines}
};

async function find(page, selectors) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    for (const sel of selectors) {
      const loc = page.locator(sel).first();
      if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) return loc;
    }
    await page.waitForTimeout(250);
  }
  throw new Error("요소를 찾지 못했어요: " + selectors.join(" | "));
}

const context = await chromium.launchPersistentContext("./.ddalkak-profile", { headless: process.env.HEADLESS === "1" });
const page = context.pages()[0] ?? (await context.newPage());
try {
  await page.goto(${q(macro.targetUrl)});
${macro.steps
  .filter((s, i) => !(i === 0 && s.type === "navigate" && s.value === macro.targetUrl))
  .map(stepCode)
  .join("")}  console.log("✅ 매크로 완료: " + ${q(macro.name)});
} catch (err) {
  console.error("❌ 매크로 실패:", err.message);
  process.exitCode = 1;
} finally {
  await page.waitForTimeout(3000);
  await context.close();
}
`;
}
