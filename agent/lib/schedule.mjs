// 예약 실행. 크롬 확장(extension/background.js)의 nextRunAt 과 같은 규칙이에요.
// 예약 목록과 변수 값(비밀번호 포함)은 이 PC의 ~/.ddalkak-agent/schedules.json 에만 저장합니다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export function nextRunAt(schedule, now = Date.now()) {
  if (!schedule || !schedule.enabled) return null;
  const [h, m, s = 0] = schedule.time.split(":").map(Number);
  const at = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, s).getTime();
  if (schedule.kind === "once") {
    const [y, mo, d] = (schedule.date || "").split("-").map(Number);
    const t = new Date(y, mo - 1, d, h, m, s).getTime();
    return t > now ? t : null;
  }
  const base = new Date(now);
  for (let add = 0; add <= 7; add++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
    const t = at(d);
    if (t <= now) continue;
    if (schedule.kind === "daily" || (schedule.weekdays || []).includes(d.getDay())) return t;
  }
  return null;
}

export function createScheduler({ file = path.join(os.homedir(), ".ddalkak-agent", "schedules.json"), run, now = () => Date.now() }) {
  let map = {};
  try {
    map = JSON.parse(readFileSync(file, "utf8"));
  } catch {}
  const timers = new Map();

  function save() {
    try {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(map, null, 2), { mode: 0o600 });
    } catch {}
  }

  function arm(id) {
    clearTimeout(timers.get(id));
    timers.delete(id);
    const it = map[id];
    if (!it) return;
    const when = nextRunAt(it.macro.schedule, now());
    it.nextRunAt = when ? new Date(when).toISOString() : null;
    if (!when) return;
    // setTimeout 은 약 24일까지만 되니 길면 나눠서 기다립니다.
    const wait = Math.min(when - now(), 2 ** 31 - 1);
    timers.set(
      id,
      setTimeout(async () => {
        if (now() + 500 < when) return arm(id);
        try {
          await run(it);
        } finally {
          arm(id);
        }
      }, Math.max(0, wait)),
    );
  }

  const list = () =>
    Object.entries(map)
      .filter(([, it]) => it.nextRunAt)
      .map(([id, it]) => ({ macroId: id, name: it.macro.name, nextRunAt: it.nextRunAt }));

  function sync(items, serverUrl) {
    const next = {};
    for (const it of items || []) {
      if (!it?.macro?.id || it.macro.platform !== "android" || it.macro.runner === "phone") continue;
      next[it.macro.id] = {
        macro: it.macro,
        // 변수 값을 안 보냈으면 이전 값(비밀번호 등)을 유지합니다.
        variables: it.variables || map[it.macro.id]?.variables || {},
        serverUrl: serverUrl || map[it.macro.id]?.serverUrl,
      };
    }
    for (const id of Object.keys(map)) if (!next[id]) clearTimeout(timers.get(id));
    map = next;
    for (const id of Object.keys(map)) arm(id);
    save();
    return list();
  }

  for (const id of Object.keys(map)) arm(id);
  return { sync, list, stop: () => timers.forEach((t) => clearTimeout(t)) };
}
