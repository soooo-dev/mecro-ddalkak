"use client";

import type { Macro } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { IconDownload } from "@/components/icons";

// 목업 내보내기. 엔진의 Playwright 내보내기(lib/macro/*)가 생기면 onExport 로 연결하세요.
function mockScript(m: Macro): string {
  const lines = m.steps.map((s) => {
    const sel = JSON.stringify(s.selector ?? "");
    switch (s.type) {
      case "navigate":
        return `  await page.goto(${JSON.stringify(s.value ?? m.targetUrl)});`;
      case "click":
        return `  await page.click(${sel});`;
      case "type":
        return `  await page.fill(${sel}, ${JSON.stringify(s.value ?? "")});`;
      case "select":
        return `  await page.selectOption(${sel}, ${JSON.stringify(s.value ?? "")});`;
      case "press":
        return `  await page.keyboard.press(${JSON.stringify(s.value ?? "Enter")});`;
      case "wait":
        return `  await page.waitForTimeout(${s.waitMs ?? 1000});`;
    }
  });
  return `// ${m.name}\nimport { chromium } from "playwright";\n\n(async () => {\n  const browser = await chromium.launch({ headless: false });\n  const page = await browser.newPage();\n${lines.join("\n")}\n  await browser.close();\n})();\n`;
}

export function ExportButton({ macro, onExport }: { macro: Macro; onExport?: (m: Macro) => void }) {
  return (
    <Button
      variant="secondary"
      onClick={() => {
        if (onExport) return onExport(macro);
        const blob = new Blob([mockScript(macro)], { type: "text/javascript" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${macro.id}.spec.js`;
        a.click();
        URL.revokeObjectURL(a.href);
      }}
    >
      <IconDownload size={16} />
      <span className="hidden sm:inline">Playwright 스크립트 내보내기</span>
      <span className="sm:hidden">내보내기</span>
    </Button>
  );
}
