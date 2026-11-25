// 웹앱이 부르는 작은 로컬 서버 (127.0.0.1 에서만 열려요).
import http from "node:http";
import { listDevices, listPackages } from "./adb.mjs";
import { adbDevice } from "./device.mjs";
import { createRecorder } from "./recorder.mjs";
import { runAppMacro } from "./player.mjs";
import { createScheduler } from "./schedule.mjs";

export const VERSION = "0.1.0";

export function createAgentServer({ appOrigins = [], makeDevice = adbDevice, devices = listDevices, packages = listPackages, scheduleFile } = {}) {
  let rec = null; // { recorder, serial, startedAt, state, steps, error, package }
  let finished = null; // 저장 전 녹화 결과
  const runs = new Map(); // macroId -> progress
  const running = new Set();

  const allowed = (origin) =>
    !!origin &&
    (appOrigins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

  async function pickSerial(serial) {
    const list = (await devices()).filter((d) => d.state === "device");
    if (serial) {
      if (!list.some((d) => d.serial === serial)) throw new Error("선택한 휴대폰이 연결돼 있지 않아요.");
      return serial;
    }
    if (!list.length) throw new Error("연결된 휴대폰이 없어요. USB 디버깅을 켜고 연결해 주세요.");
    return list[0].serial;
  }

  async function report(serverUrl, macroId, run) {
    if (!serverUrl) return;
    try {
      await fetch(`${serverUrl}/api/macros/${encodeURIComponent(macroId)}/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(run),
      });
    } catch {}
  }

  async function startRun(macro, variables, serial, serverUrl, trigger) {
    if (running.has(macro.id)) throw new Error("이미 실행 중인 매크로예요.");
    if (rec?.state === "recording") throw new Error("녹화 중에는 실행할 수 없어요.");
    const s = await pickSerial(serial);
    const runId = "run_" + Math.random().toString(36).slice(2, 12);
    running.add(macro.id);
    const started = { id: runId, startedAt: new Date().toISOString(), status: "running" };
    report(serverUrl, macro.id, started);
    runs.set(macro.id, { runId, trigger, status: "running", stepIndex: -1, total: macro.steps.length });
    const done = runAppMacro(makeDevice(s), macro, variables, {
      runId,
      onProgress: (p) => runs.set(macro.id, { runId, trigger, ...p }),
    }).then(async (run) => {
      running.delete(macro.id);
      await report(serverUrl, macro.id, run);
      return run;
    });
    return { runId, done };
  }

  const scheduler = createScheduler({
    file: scheduleFile,
    run: async (it) => {
      const r = await startRun(it.macro, it.variables, undefined, it.serverUrl, "schedule").catch((e) => {
        console.error(`[예약] ${it.macro.name}: ${e.message}`);
        return null;
      });
      if (r) await r.done;
    },
  });

  const routes = {
    "GET /status": async () => {
      let list = [];
      let adbError = null;
      try {
        list = await devices();
      } catch (e) {
        adbError = e.message;
      }
      return { version: VERSION, adb: { ok: !adbError, error: adbError }, devices: list, recording: rec?.state === "recording", running: [...running] };
    },
    "GET /packages": async (q) => ({ packages: await packages(await pickSerial(q.get("serial"))) }),
    "POST /record/start": async (_, body) => {
      if (rec?.state === "recording") throw new Error("이미 녹화 중이에요.");
      const serial = await pickSerial(body.serial);
      const r = { serial, startedAt: new Date().toISOString(), state: "starting", steps: [], error: null, package: body.package || "" };
      rec = r;
      finished = null;
      r.recorder = createRecorder(makeDevice(serial), { pkg: body.package, onStep: (_s, all) => (r.steps = all) });
      try {
        const res = await r.recorder.start();
        r.package = res.package;
        r.state = "recording";
      } catch (e) {
        r.recorder.cancel();
        rec = null;
        throw e;
      }
      return { package: r.package, steps: r.steps };
    },
    "GET /record": async () => ({
      state: rec?.state ?? (finished ? "finished" : "idle"),
      package: rec?.package ?? finished?.package,
      steps: rec?.steps ?? finished?.steps ?? [],
      recording: finished,
    }),
    "POST /record/stop": async () => {
      if (!rec) return finished;
      const r = rec;
      const steps = await r.recorder.stop();
      finished = {
        startUrl: `android-app://${r.package}`,
        package: r.package,
        startedAt: r.startedAt,
        finishedAt: new Date().toISOString(),
        steps,
      };
      rec = null;
      return finished;
    },
    "POST /record/cancel": async () => {
      rec?.recorder.cancel();
      rec = null;
      finished = null;
      return null;
    },
    "POST /record/clear": async () => {
      finished = null;
      return true;
    },
    "POST /run": async (_, body, origin) => {
      if (!body.macro?.id || !Array.isArray(body.macro.steps)) throw new Error("매크로 정보가 없어요.");
      const { runId } = await startRun(body.macro, body.variables || {}, body.serial, origin, "manual");
      return { started: true, runId };
    },
    "GET /run": async (q) => runs.get(q.get("macroId")) || null,
    "POST /schedules": async (_, body, origin) => ({ scheduled: scheduler.sync(body.items, origin) }),
    "GET /schedules": async () => ({ scheduled: scheduler.list() }),
  };

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    const ok = allowed(origin);
    if (ok) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      // 크롬의 사설망 접근 확인 (https 페이지 → localhost)
      res.setHeader("Access-Control-Allow-Private-Network", "true");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(ok ? 204 : 403).end();
      return;
    }
    // 다른 사이트가 내 휴대폰을 조작하지 못하게, 허용한 웹앱 주소에서 온 요청만 받습니다.
    if (origin && !ok) {
      res.writeHead(403, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "허용되지 않은 주소예요." }));
      return;
    }
    const url = new URL(req.url, "http://127.0.0.1");
    const handler = routes[`${req.method} ${url.pathname}`];
    if (!handler) {
      res.writeHead(404, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "없는 주소예요." }));
      return;
    }
    try {
      let body = {};
      if (req.method === "POST") {
        let raw = "";
        for await (const c of req) {
          raw += c;
          if (raw.length > 5e6) throw new Error("요청이 너무 커요.");
        }
        body = raw ? JSON.parse(raw) : {};
      }
      const data = await handler(url.searchParams, body, ok ? origin : appOrigins[0]);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify({ ok: true, data }));
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify({ ok: false, error: String(e.message || e) }));
    }
  });

  return { server, scheduler };
}
