// getevent -lt 줄을 읽어 탭/길게 누르기/밀기/뒤로 가기로 바꿉니다.
// 좌표는 화면 비율(0~1, 지금 방향 기준)로 돌려줘요.

const LINE = /^\[\s*([\d.]+)\]\s+(\S+):\s+(\S+)\s+(\S+)\s+(\S+)/;

/** 터치스크린 원래 좌표(세로 기준) → 지금 화면 방향 기준 비율 */
export function toScreen(raw, range, rotation = 0) {
  const nx = (raw.x - range.minX) / Math.max(1, range.maxX - range.minX);
  const ny = (raw.y - range.minY) / Math.max(1, range.maxY - range.minY);
  const c = (v) => Math.max(0, Math.min(1, v));
  if (rotation === 1) return { x: c(ny), y: c(1 - nx) };
  if (rotation === 2) return { x: c(1 - nx), y: c(1 - ny) };
  if (rotation === 3) return { x: c(1 - ny), y: c(nx) };
  return { x: c(nx), y: c(ny) };
}

export function classify(start, end, durationMs) {
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  if (dist < 0.03) return durationMs >= 550 ? "longpress" : "tap";
  return "swipe";
}

/**
 * @param {{ range, getRotation: () => number, onGesture: (g) => void }} opts
 * g: { kind: "tap"|"longpress"|"swipe"|"back", start, end, durationMs, at }
 */
export function createGestureParser({ range, getRotation = () => 0, onGesture, onDown = () => {} }) {
  let slot = 0;
  let down = false;
  let cur = { x: null, y: null };
  let start = null;
  let startT = 0;
  let last = null;
  let pendingUp = false;

  function finish(t) {
    if (!start || !last) return;
    const rot = getRotation();
    const s = toScreen(start, range, rot);
    const e = toScreen(last, range, rot);
    const durationMs = Math.round((t - startT) * 1000);
    onGesture({ kind: classify(s, e, durationMs), start: s, end: e, durationMs, at: startT });
    start = null;
    last = null;
  }

  return function feed(line) {
    const m = LINE.exec(line);
    if (!m) return;
    const t = Number(m[1]);
    const dev = m[2];
    const [, , , type, code, value] = m;
    // 뒤로 가기 버튼은 터치스크린이 아닌 다른 입력 장치에서 올 수 있어요.
    if (type === "EV_KEY" && code === "KEY_BACK" && value === "UP") {
      onGesture({ kind: "back", at: t });
      return;
    }
    if (range.path && dev !== range.path) return;

    if (type === "EV_ABS") {
      if (code === "ABS_MT_SLOT") slot = parseInt(value, 16);
      if (slot !== 0) return;
      if (code === "ABS_MT_TRACKING_ID") {
        if (value === "ffffffff") pendingUp = true;
        else if (!down) {
          down = true;
          start = null;
          startT = t;
          onDown();
        }
      }
      if (code === "ABS_MT_POSITION_X") cur.x = parseInt(value, 16);
      if (code === "ABS_MT_POSITION_Y") cur.y = parseInt(value, 16);
    } else if (type === "EV_KEY" && code === "BTN_TOUCH") {
      if (value === "DOWN" && !down) {
        down = true;
        start = null;
        startT = t;
        onDown();
      } else if (value === "UP") pendingUp = true;
    } else if (type === "EV_SYN" && code === "SYN_REPORT") {
      if (down && cur.x !== null && cur.y !== null) {
        if (!start) start = { ...cur };
        last = { ...cur };
      }
      if (pendingUp && down) {
        down = false;
        pendingUp = false;
        finish(t);
      }
    }
  };
}
