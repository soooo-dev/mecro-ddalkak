// 앱 매크로 재생. 단계마다 화면 트리에서 요소를 찾아 누르고, 못 찾으면 녹화한 위치를 씁니다.
import { center, parseTree, queryAll } from "./ui-tree.mjs";
import { KEY } from "./device.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function find(device, step, timeoutMs) {
  const sels = [step.selector, ...(step.fallbackSelectors || [])].filter(Boolean);
  if (!sels.length) return null;
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const nodes = parseTree(await device.dumpUi());
    for (const sel of sels) {
      const found = queryAll(nodes, sel).filter((n) => n.enabled);
      if (found.length) return found[0];
    }
    if (Date.now() > deadline) return undefined;
    await sleep(300);
  }
}

/** 단계 하나 실행. 실패하면 Error 를 던집니다. */
export async function execStep(device, step, size, { timeoutMs = 15000 } = {}) {
  const at = (p) => ({ x: p.x * size.width, y: p.y * size.height });

  async function locate() {
    const n = await find(device, step, timeoutMs);
    if (n) return center(n);
    // 선택자가 있는데 못 찾았으면, 위치로 누르면 엉뚱한 걸 누를 수 있어서 멈춥니다.
    if (n === undefined) throw new Error(`화면에서 찾지 못했어요: ${step.label}`);
    if (!step.point) throw new Error(`누를 곳이 없어요: ${step.label}`);
    // 위치만 있는 단계는 화면이 바뀔 시간을 조금 줍니다.
    await sleep(1200);
    return at(step.point);
  }

  switch (step.type) {
    case "launch":
      await device.stopApp?.(step.value).catch(() => {});
      await device.launchApp(step.value);
      await sleep(2500);
      return;
    case "tap": {
      const p = await locate();
      await device.tap(p.x, p.y);
      return;
    }
    case "longpress": {
      const p = await locate();
      await device.swipe(p.x, p.y, p.x, p.y, step.durationMs || 800);
      return;
    }
    case "swipe": {
      if (!step.point || !step.to) throw new Error("밀 방향이 없어요.");
      await sleep(600);
      const a = at(step.point);
      const b = at(step.to);
      await device.swipe(a.x, a.y, b.x, b.y, step.durationMs || 300);
      return;
    }
    case "type": {
      const n = await find(device, step, timeoutMs);
      if (n === undefined) throw new Error(`입력란을 찾지 못했어요: ${step.label}`);
      const p = n ? center(n) : step.point ? at(step.point) : null;
      if (!p) throw new Error(`입력란 위치가 없어요: ${step.label}`);
      await device.tap(p.x, p.y);
      await sleep(400);
      // 원래 있던 글자를 지웁니다.
      const len = n && !n.password ? n.text.length : 0;
      if (len > 0) await device.key(KEY.MOVE_END, ...Array(Math.min(len, 200)).fill(KEY.DEL));
      await device.typeText(step.value ?? "");
      return;
    }
    case "back":
      await device.key(KEY.BACK);
      return;
    case "press":
      await device.key(KEY.ENTER);
      return;
    case "wait":
      await sleep(step.waitMs ?? 1000);
      return;
    default:
      throw new Error(`앱 매크로에서 쓸 수 없는 단계예요: ${step.type}`);
  }
}

/**
 * 매크로 전체 실행. onProgress({ status, stepIndex, total, label?, message? })
 * 결과는 웹앱의 MacroRun 모양입니다.
 */
export async function runAppMacro(device, macro, variables = {}, { onProgress = () => {}, runId, settleMs = 900, timeoutMs } = {}) {
  const run = { id: runId || "run_" + Math.random().toString(36).slice(2, 12), startedAt: new Date().toISOString(), status: "running" };
  const vars = {};
  for (const v of macro.variables || []) vars[v.name] = v.defaultValue ?? "";
  Object.assign(vars, variables);
  const total = macro.steps.length;
  let i = -1;
  try {
    onProgress({ status: "running", stepIndex: -1, total });
    await device.wakeUp?.().catch(() => {});
    const size = await device.screenSize();
    for (i = 0; i < total; i++) {
      const step = { ...macro.steps[i] };
      if (step.variable && step.variable in vars) step.value = vars[step.variable];
      onProgress({ status: "running", stepIndex: i, total, label: step.label });
      await execStep(device, step, size, { timeoutMs });
      await sleep(step.type === "type" ? 300 : settleMs);
    }
    Object.assign(run, { status: "success", finishedAt: new Date().toISOString(), message: "모든 단계를 완료했어요" });
    onProgress({ status: "success", stepIndex: total, total });
  } catch (e) {
    Object.assign(run, { status: "failed", finishedAt: new Date().toISOString(), failedStep: i >= 0 ? i : undefined, message: String(e.message || e) });
    onProgress({ status: "failed", stepIndex: i, total, message: run.message });
  }
  return run;
}
