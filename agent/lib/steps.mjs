// 녹화한 동작 → 매크로 단계 (lib/types.ts 의 Step 과 같은 모양)
import { candidates, clickableAt, describe, area } from "./ui-tree.mjs";

const rid = () => "st_" + Math.random().toString(36).slice(2, 12);
const pct = (v) => Math.round(v * 100);

function direction(s, e) {
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? "위로" : "아래로";
  return dx < 0 ? "왼쪽으로" : "오른쪽으로";
}

/**
 * 탭/길게 누르기 → 단계. 입력란을 누른 건 '입력' 단계가 대신하니 null.
 * nodes: 누르기 직전 화면 트리, size: { width, height }
 */
export function pressStep(g, nodes, size) {
  const px = g.start.x * size.width;
  const py = g.start.y * size.height;
  const point = { x: Math.round(g.start.x * 10000) / 10000, y: Math.round(g.start.y * 10000) / 10000 };
  const verb = g.kind === "longpress" ? "길게 누르기" : "누르기";
  const extra = g.kind === "longpress" ? { durationMs: Math.max(600, Math.min(g.durationMs, 3000)) } : {};
  const hit = nodes && nodes.length ? clickableAt(nodes, px, py) : { inner: null, target: null };
  const target = hit.target;
  if (target && target.editable && g.kind === "tap") return null;
  // 화면의 절반 넘게 차지하는 요소는 '그 요소'라고 보기 어려워서 위치로만 기억합니다.
  const big = !target || area(target) > 0.5 * size.width * size.height;
  const sels = big ? [] : candidates(target, nodes).concat(hit.inner && hit.inner !== target ? candidates(hit.inner, nodes) : []);
  const uniq = [...new Set(sels)];
  const name = uniq.length ? describe(target, nodes) : "";
  return {
    id: rid(),
    type: g.kind === "longpress" ? "longpress" : "tap",
    label: name ? `'${name}' ${verb}` : `화면 (${pct(point.x)}%, ${pct(point.y)}%) ${verb}`,
    ...(uniq.length ? { selector: uniq[0], fallbackSelectors: uniq.slice(1, 5) } : {}),
    point,
    ...extra,
  };
}

export function swipeStep(g) {
  const r = (p) => ({ x: Math.round(p.x * 10000) / 10000, y: Math.round(p.y * 10000) / 10000 });
  return {
    id: rid(),
    type: "swipe",
    label: `화면 ${direction(g.start, g.end)} 밀기`,
    point: r(g.start),
    to: r(g.end),
    durationMs: Math.max(150, Math.min(g.durationMs || 300, 2000)),
  };
}

export const backStep = () => ({ id: rid(), type: "back", label: "뒤로 가기" });

export const launchStep = (pkg, label) => ({ id: rid(), type: "launch", label: `'${label || pkg}' 앱 열기`, value: pkg });

/** 입력란 글자가 바뀐 것 → 입력 단계 */
export function typeStep(field, nodes, value) {
  const sels = candidates(field, nodes);
  const name = field.desc || (field.id ? field.id.split("/").pop() : "") || "입력란";
  if (field.password) {
    return {
      id: rid(),
      type: "type",
      label: `'${name}'에 비밀번호 입력`,
      ...(sels.length ? { selector: sels[0], fallbackSelectors: sels.slice(1, 5) } : {}),
      value: "",
      variable: "비밀번호",
      point: centerPoint(field, nodes),
    };
  }
  // 입력한 글자로 찾으면 다음 실행 때 못 찾으니 글자 선택자는 뺍니다.
  const stable = sels.filter((s) => !s.includes("text="));
  return {
    id: rid(),
    type: "type",
    label: `'${name}'에 '${value}' 입력`,
    ...(stable.length ? { selector: stable[0], fallbackSelectors: stable.slice(1, 5) } : {}),
    value,
    point: centerPoint(field, nodes),
  };
}

function centerPoint(n, nodes) {
  const root = nodes.find((x) => !x.parent) || n;
  const W = Math.max(1, root.bounds.r);
  const H = Math.max(1, root.bounds.b);
  const c = { x: (n.bounds.l + n.bounds.r) / 2 / W, y: (n.bounds.t + n.bounds.b) / 2 / H };
  return { x: Math.round(c.x * 10000) / 10000, y: Math.round(c.y * 10000) / 10000 };
}
