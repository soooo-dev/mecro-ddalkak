import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Macro, MacroRun } from "../types";
import { newId } from "./ids";
import { normalizeMacroInput } from "./validate";

// 저장소: Redis(Upstash REST) 환경 변수가 있으면 Redis, 없으면 서버의 JSON 파일 하나.
// Vercel 같은 서버리스에서는 파일이 유지되지 않으니 Upstash Redis 를 연결하세요
// (Vercel Marketplace 에서 Upstash 를 붙이면 KV_REST_API_URL / KV_REST_API_TOKEN 이 자동으로 들어옵니다).
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_KEY = process.env.MACRO_REDIS_KEY || "ddalkak:macros";
const useRedis = Boolean(REDIS_URL && REDIS_TOKEN);

// Redis 없이 Vercel 에서 돌 때는 쓰기 가능한 /tmp 로 대신 씁니다 (임시: 인스턴스가 바뀌면 사라짐).
const DATA_FILE =
  process.env.MACRO_DATA_FILE ||
  (process.env.VERCEL ? path.join("/tmp", "ddalkak", "macros.json") : path.join(process.cwd(), "data", "macros.json"));

let queue: Promise<unknown> = Promise.resolve();
/** 쓰기를 직렬화해서 동시 요청이 서로 덮어쓰지 않게 합니다 (같은 인스턴스 안에서). */
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}

async function redis(command: unknown[]): Promise<unknown> {
  const res = await fetch(REDIS_URL!.replace(/\/$/, ""), {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string };
  if (!res.ok || body.error) throw new Error(`Redis 오류: ${body.error || res.status}`);
  return body.result;
}

function parse(text: string | null | undefined): Macro[] {
  if (!text) return [];
  const data = JSON.parse(text);
  return Array.isArray(data) ? data : [];
}

async function readAll(): Promise<Macro[]> {
  if (useRedis) return parse((await redis(["GET", REDIS_KEY])) as string | null);
  try {
    return parse(await fs.readFile(/*turbopackIgnore: true*/ DATA_FILE, "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

async function writeAll(macros: Macro[]): Promise<void> {
  if (useRedis) {
    await redis(["SET", REDIS_KEY, JSON.stringify(macros)]);
    return;
  }
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(macros, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

export async function listMacros(): Promise<Macro[]> {
  const all = await readAll();
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getMacro(id: string): Promise<Macro | undefined> {
  return (await readAll()).find((m) => m.id === id);
}

export function createMacro(input: unknown): Promise<Macro> {
  return serialize(async () => {
    const all = await readAll();
    const now = new Date().toISOString();
    const macro: Macro = { id: newId("mc"), ...normalizeMacroInput(input), createdAt: now, updatedAt: now };
    all.push(macro);
    await writeAll(all);
    return macro;
  });
}

export function updateMacro(id: string, input: unknown): Promise<Macro | undefined> {
  return serialize(async () => {
    const all = await readAll();
    const i = all.findIndex((m) => m.id === id);
    if (i < 0) return undefined;
    const prev = all[i];
    const next: Macro = {
      ...prev,
      ...normalizeMacroInput(input, prev),
      id: prev.id,
      createdAt: prev.createdAt,
      updatedAt: new Date().toISOString(),
    };
    all[i] = next;
    await writeAll(all);
    return next;
  });
}

export function deleteMacro(id: string): Promise<boolean> {
  return serialize(async () => {
    const all = await readAll();
    const next = all.filter((m) => m.id !== id);
    if (next.length === all.length) return false;
    await writeAll(next);
    return true;
  });
}

/** 확장 프로그램이 보낸 실행 결과를 기록합니다. */
export function recordRun(id: string, run: Partial<MacroRun>): Promise<Macro | undefined> {
  return serialize(async () => {
    const all = await readAll();
    const m = all.find((x) => x.id === id);
    if (!m) return undefined;
    const status = run.status === "success" || run.status === "failed" ? run.status : "running";
    m.lastRun = {
      id: typeof run.id === "string" ? run.id.slice(0, 64) : newId("run"),
      startedAt: typeof run.startedAt === "string" ? run.startedAt : new Date().toISOString(),
      finishedAt: typeof run.finishedAt === "string" ? run.finishedAt : undefined,
      status,
      failedStep: typeof run.failedStep === "number" ? run.failedStep : undefined,
      message: typeof run.message === "string" ? run.message.slice(0, 1000) : undefined,
    };
    m.status = status === "running" ? "running" : status === "failed" ? "error" : "ready";
    await writeAll(all);
    return m;
  });
}
