import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Macro, MacroRun } from "../types";
import { newId } from "./ids";
import { normalizeMacroInput } from "./validate";

// v1 저장소: 서버의 JSON 파일 하나. 나중에 DB로 바꿀 때 이 파일만 교체하면 됩니다.
const DATA_FILE = process.env.MACRO_DATA_FILE || path.join(process.cwd(), "data", "macros.json");

let queue: Promise<unknown> = Promise.resolve();
/** 파일 쓰기를 직렬화해서 동시 요청이 서로 덮어쓰지 않게 합니다. */
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}

async function readAll(): Promise<Macro[]> {
  try {
    const text = await fs.readFile(/*turbopackIgnore: true*/ DATA_FILE, "utf8");
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

async function writeAll(macros: Macro[]): Promise<void> {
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
