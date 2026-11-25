// 휴대폰 화면 조작 녹화.
// 터치는 getevent 로 받고, 무엇을 눌렀는지는 누르기 직전의 화면 트리(uiautomator)로 알아냅니다.
// 글자 입력은 화면 트리에서 입력란 글자가 바뀐 것으로 알아내요 (키보드 입력은 getevent 로 안 보여서).
import { createGestureParser } from "./gestures.mjs";
import { fieldKey, packageOf, parseTree } from "./ui-tree.mjs";
import { backStep, launchStep, pressStep, swipeStep, typeStep } from "./steps.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {object} device  device.mjs 의 adbDevice 또는 가짜 기기
 * @param {{ pkg?: string, onStep?: (step, steps) => void, refreshMs?: number }} opts
 */
export function createRecorder(device, { pkg, onStep = () => {}, refreshMs = 400 } = {}) {
  const steps = [];
  let active = false;
  let size = { width: 1080, height: 2400 };
  let rot = 0;
  let tree = null; // 가장 최근 화면 트리 { nodes, at }
  let atDown = null; // 손가락이 닿을 때의 트리
  let dirty = true;
  let stream = null;
  let loop = null;
  let lastFields = new Map(); // fieldKey -> text
  const pendingTypes = new Map(); // fieldKey -> { field, nodes }
  let startPkg = pkg || "";

  function push(step) {
    if (!step) return;
    steps.push(step);
    onStep(step, steps.slice());
  }

  function flushTypes() {
    for (const { field, nodes } of pendingTypes.values()) {
      push(typeStep(field, nodes, field.text));
    }
    pendingTypes.clear();
  }

  function onTree(nodes) {
    // 입력란 글자가 바뀌었으면 입력 단계 후보로 둡니다 (다음 동작 전에 기록).
    const fields = new Map();
    for (const n of nodes) if (n.editable) fields.set(fieldKey(n), n);
    for (const [k, n] of fields) {
      const before = lastFields.get(k);
      if (before !== undefined && before !== n.text && (n.text || pendingTypes.has(k))) {
        pendingTypes.set(k, { field: n, nodes });
      }
    }
    lastFields = new Map([...fields].map(([k, n]) => [k, n.text]));
  }

  async function refresh() {
    const nodes = parseTree(await device.dumpUi());
    tree = { nodes, at: Date.now() };
    onTree(nodes);
    return nodes;
  }

  async function refreshLoop() {
    while (active) {
      try {
        await refresh();
        dirty = false;
      } catch {
        await sleep(500);
      }
      // 동작이 있었으면 바로, 아니면 조금 쉬었다가 다시 읽습니다.
      const until = Date.now() + (dirty ? 0 : refreshMs);
      while (active && !dirty && Date.now() < until) await sleep(50);
    }
  }

  function onGesture(g) {
    if (!active) return;
    const nodes = (atDown || tree)?.nodes || [];
    atDown = null;
    flushTypes();
    if (g.kind === "back") push(backStep());
    else if (g.kind === "swipe") push(swipeStep(g));
    else push(pressStep(g, nodes, size));
    dirty = true;
  }

  return {
    steps,
    get active() {
      return active;
    },
    async start() {
      await device.wakeUp?.().catch(() => {});
      size = await device.screenSize();
      rot = size.rotation || 0;
      const range = await device.touchRange();
      if (startPkg) {
        await device.launchApp(startPkg);
        await sleep(1500);
      }
      const nodes = await refresh().catch(() => []);
      if (!startPkg) startPkg = packageOf(nodes);
      if (!startPkg) throw new Error("열려 있는 앱을 알아내지 못했어요. 녹화할 앱을 골라 주세요.");
      push(launchStep(startPkg));
      active = true;
      const feed = createGestureParser({
        range,
        getRotation: () => rot,
        onGesture,
        onDown: () => {
          atDown = tree;
        },
      });
      stream = device.streamGetevent(feed);
      loop = refreshLoop();
      return { package: startPkg };
    },
    /** 녹화를 끝냅니다. 마지막 입력까지 읽고 단계 목록을 돌려줘요. */
    async stop() {
      if (!active) return steps.slice();
      await refresh().catch(() => {});
      flushTypes();
      active = false;
      stream?.stop();
      await loop?.catch(() => {});
      return steps.slice();
    },
    cancel() {
      active = false;
      stream?.stop();
    },
    get package() {
      return startPkg;
    },
  };
}
