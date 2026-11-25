// 매크로 단계를 차례로 실행합니다. 크롬 확장의 runMacro(extension/background.js)와 같은 순서·규칙이에요.
// 실제 페이지 조작은 PageDriver(앱에서는 WebView)가 맡습니다.
import type { Macro, MacroRun, Step } from "../types";

export interface PageDriver {
  /** 주소로 이동하고 로딩이 끝날 때까지 기다립니다. */
  navigate(url: string): Promise<void>;
  /** 단계 하나를 페이지 안에서 실행합니다. 실행 도중 페이지가 바뀌면 navigated: true */
  exec(step: Step): Promise<{ ok: boolean; error?: string; navigated?: boolean }>;
  /** ms 만큼 기다린 뒤, 로딩 중이면 로딩이 끝날 때까지 기다립니다. */
  settle(ms: number): Promise<void>;
}

export interface RunProgress {
  status: "running" | "success" | "failed";
  stepIndex: number;
  total: number;
  label?: string;
  message?: string;
}

export async function runSteps(
  macro: Macro,
  variables: Record<string, string>,
  driver: PageDriver,
  onProgress: (p: RunProgress) => void,
  isStopped: () => boolean,
  runId: string,
): Promise<MacroRun> {
  const run: MacroRun = { id: runId, startedAt: new Date().toISOString(), status: "running" };
  const vars: Record<string, string> = {};
  for (const v of macro.variables || []) vars[v.name] = v.defaultValue ?? "";
  Object.assign(vars, variables);
  const total = macro.steps.length;
  let current = -1;

  try {
    onProgress({ status: "running", stepIndex: -1, total, label: "시작 페이지 여는 중" });
    await driver.navigate(macro.targetUrl);
    for (let i = 0; i < total; i++) {
      if (isStopped()) throw new Error("중지했어요.");
      current = i;
      const step: Step = { ...macro.steps[i] };
      if (step.variable && step.variable in vars) step.value = vars[step.variable];
      onProgress({ status: "running", stepIndex: i, total, label: step.label });

      if (step.type === "navigate") {
        if (i === 0 && step.value === macro.targetUrl) continue;
        await driver.navigate(step.value || macro.targetUrl);
        continue;
      }
      const res = await driver.exec(step);
      // 클릭/엔터로 페이지가 넘어가면 결과가 오기 전에 연결이 끊기는데, 이건 정상입니다.
      if (!res.ok && !(res.navigated && (step.type === "click" || step.type === "press"))) {
        throw new Error(res.error || "단계 실행 실패");
      }
      await driver.settle(step.type === "type" ? 100 : 500);
    }
    Object.assign(run, { status: "success", finishedAt: new Date().toISOString() });
    onProgress({ status: "success", stepIndex: total, total });
  } catch (e) {
    Object.assign(run, {
      status: "failed",
      finishedAt: new Date().toISOString(),
      failedStep: current >= 0 ? current : undefined,
      message: String((e as Error).message || e),
    });
    onProgress({ status: "failed", stepIndex: current, total, message: run.message });
  }
  return run;
}
