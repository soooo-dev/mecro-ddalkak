// uiautomator 화면 트리 읽기, 위치로 요소 찾기, 선택자 만들기/찾기.
// 선택자 형식: id=<resource-id>, text=<글자>, desc=<content-desc>. 여러 개를 && 로 묶을 수 있어요.

const decode = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");

function parseAttrs(src) {
  const attrs = {};
  const re = /([\w:-]+)="([^"]*)"/g;
  let m;
  while ((m = re.exec(src))) attrs[m[1]] = decode(m[2]);
  return attrs;
}

/** XML → 노드 배열 (부모 연결 포함) */
export function parseTree(xml) {
  const nodes = [];
  const stack = [];
  const re = /<node\b([^>]*?)(\/?)>|<\/node>/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[0] === "</node>") {
      stack.pop();
      continue;
    }
    const a = parseAttrs(m[1]);
    const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(a.bounds || "");
    const node = {
      index: nodes.length,
      parent: stack.length ? stack[stack.length - 1] : null,
      text: a.text || "",
      id: a["resource-id"] || "",
      desc: a["content-desc"] || "",
      cls: a.class || "",
      pkg: a.package || "",
      clickable: a.clickable === "true",
      longClickable: a["long-clickable"] === "true",
      enabled: a.enabled !== "false",
      password: a.password === "true",
      focused: a.focused === "true",
      editable: /EditText|AutoCompleteTextView/.test(a.class || ""),
      bounds: b ? { l: +b[1], t: +b[2], r: +b[3], b: +b[4] } : { l: 0, t: 0, r: 0, b: 0 },
    };
    nodes.push(node);
    if (m[2] !== "/") stack.push(node);
  }
  return nodes;
}

export const area = (n) => Math.max(0, n.bounds.r - n.bounds.l) * Math.max(0, n.bounds.b - n.bounds.t);
export const center = (n) => ({ x: (n.bounds.l + n.bounds.r) / 2, y: (n.bounds.t + n.bounds.b) / 2 });
const contains = (n, x, y) => x >= n.bounds.l && x < n.bounds.r && y >= n.bounds.t && y < n.bounds.b;

/** 그 위치에서 가장 안쪽(작은) 요소 */
export function nodeAt(nodes, x, y) {
  let best = null;
  for (const n of nodes) {
    if (!contains(n, x, y) || area(n) === 0) continue;
    if (!best || area(n) <= area(best)) best = n;
  }
  return best;
}

/** 눌린 요소: 누를 수 있는 가장 가까운 조상 (없으면 그 요소) */
export function clickableAt(nodes, x, y) {
  const inner = nodeAt(nodes, x, y);
  let cur = inner;
  while (cur && !cur.clickable && !cur.editable) cur = cur.parent;
  return { inner, target: cur || inner };
}

/** 글자: 자기 글자, 없으면 안쪽 요소들의 글자를 모읍니다 */
export function textOf(n, nodes) {
  if (n.text) return n.text.trim();
  if (n.desc) return n.desc.trim();
  const inside = nodes.filter((o) => o !== n && isDescendant(o, n) && (o.text || o.desc));
  return inside
    .map((o) => (o.text || o.desc).trim())
    .join(" ")
    .trim();
}

function isDescendant(n, anc) {
  for (let p = n.parent; p; p = p.parent) if (p === anc) return true;
  return false;
}

function matches(n, sel, nodes) {
  return sel.split("&&").every((part) => {
    const i = part.indexOf("=");
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1);
    if (k === "id") return n.id === v;
    // 글자가 없는 버튼은 안쪽 글자로 찾지만, 목록 같은 큰 묶음은 제외합니다.
    if (k === "text") return n.text === v || (!n.text && n.clickable && textOf(n, nodes) === v);
    if (k === "desc") return n.desc === v;
    return false;
  });
}

/** 선택자에 맞는 요소들 */
export function queryAll(nodes, sel) {
  const hits = nodes.filter((n) => area(n) > 0 && matches(n, sel, nodes));
  // 버튼과 그 안의 글자가 같이 맞으면 바깥쪽(버튼)만 남깁니다.
  const set = new Set(hits);
  return hits.filter((n) => {
    for (let p = n.parent; p; p = p.parent) if (set.has(p)) return false;
    return true;
  });
}

/** 요소 하나를 다시 찾을 선택자 후보들 (유일한 것만, 좋은 순서대로) */
export function candidates(n, nodes) {
  const list = [];
  const add = (sel) => {
    if (sel && !list.includes(sel) && queryAll(nodes, sel).length === 1) list.push(sel);
  };
  const t = n.password ? "" : textOf(n, nodes);
  if (n.id && t && t.length <= 40) add(`id=${n.id}&&text=${t}`);
  if (n.id) add(`id=${n.id}`);
  if (n.desc) add(`desc=${n.desc}`);
  if (t && t.length <= 40) add(`text=${t}`);
  return list;
}

/** 사람이 읽는 이름 */
export function describe(n, nodes) {
  const t = n.password ? "" : textOf(n, nodes);
  if (t) return t.length > 30 ? t.slice(0, 30) + "…" : t;
  if (n.id) return n.id.split("/").pop();
  return n.cls.split(".").pop() || "화면";
}

/** 입력란 비교용 키 */
export const fieldKey = (n) => n.id || `${n.cls}@${n.bounds.l},${n.bounds.t}`;

/** 화면의 패키지(앱) */
export function packageOf(nodes) {
  const counts = new Map();
  for (const n of nodes) if (n.pkg) counts.set(n.pkg, (counts.get(n.pkg) || 0) + area(n));
  let best = "";
  let max = -1;
  for (const [k, v] of counts) if (v > max && k !== "com.android.systemui") [best, max] = [k, v];
  return best;
}
