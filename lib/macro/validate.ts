import type { Macro, MacroSchedule, MacroVariable, Step, StepType } from "../types";
import { newId } from "./ids";

const STEP_TYPES: StepType[] = ["navigate", "click", "type", "select", "press", "wait"];

export class ValidationError extends Error {}

function str(v: unknown, max = 2000): string | undefined {
  if (typeof v !== "string") return undefined;
  return v.slice(0, max);
}

export function normalizeStep(raw: unknown): Step {
  if (!raw || typeof raw !== "object") throw new ValidationError("단계 형식이 올바르지 않아요.");
  const r = raw as Record<string, unknown>;
  const type = r.type as StepType;
  if (!STEP_TYPES.includes(type)) throw new ValidationError(`알 수 없는 단계 종류: ${String(r.type)}`);
  const step: Step = {
    id: str(r.id, 64) || newId("st"),
    type,
    label: str(r.label, 300) || type,
  };
  const selector = str(r.selector);
  if (selector) step.selector = selector;
  if (Array.isArray(r.fallbackSelectors)) {
    step.fallbackSelectors = r.fallbackSelectors
      .filter((s): s is string => typeof s === "string")
      .slice(0, 10)
      .map((s) => s.slice(0, 2000));
  }
  const value = str(r.value, 5000);
  if (value !== undefined) step.value = value;
  const variable = str(r.variable, 64);
  if (variable) step.variable = variable;
  if (typeof r.waitMs === "number" && Number.isFinite(r.waitMs)) {
    step.waitMs = Math.max(0, Math.min(r.waitMs, 10 * 60 * 1000));
  }
  const pageUrl = str(r.pageUrl);
  if (pageUrl) step.pageUrl = pageUrl;

  if ((type === "click" || type === "type" || type === "select") && !step.selector) {
    throw new ValidationError(`'${step.label}' 단계에 선택자가 없어요.`);
  }
  if (type === "navigate" && !step.value) {
    throw new ValidationError("이동 단계에 URL이 없어요.");
  }
  return step;
}

function normalizeVariables(raw: unknown): MacroVariable[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v) => v && typeof v === "object" && typeof (v as MacroVariable).name === "string")
    .map((v) => {
      const r = v as MacroVariable;
      const out: MacroVariable = {
        name: r.name.slice(0, 64),
        label: (str(r.label, 100) || r.name).slice(0, 100),
        defaultValue: r.secret ? "" : str(r.defaultValue, 5000) ?? "",
      };
      if (r.secret) out.secret = true;
      return out;
    });
}

function normalizeSchedule(raw: unknown): MacroSchedule | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const kind = r.kind;
  if (kind !== "once" && kind !== "daily" && kind !== "weekly") return undefined;
  const time = str(r.time, 8);
  if (!time || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) {
    throw new ValidationError("예약 시간은 HH:mm 형식이어야 해요.");
  }
  const s: MacroSchedule = { enabled: Boolean(r.enabled), kind, time };
  if (kind === "once") {
    const date = str(r.date, 10);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new ValidationError("한 번 실행은 날짜(YYYY-MM-DD)가 필요해요.");
    }
    s.date = date;
  }
  if (kind === "weekly") {
    const days = Array.isArray(r.weekdays)
      ? r.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
      : [];
    if (days.length === 0) throw new ValidationError("매주 실행은 요일을 하나 이상 골라야 해요.");
    s.weekdays = [...new Set(days)].sort();
  }
  return s;
}

/** 클라이언트가 보낸 매크로 입력(생성/수정)을 검증하고 정리합니다. */
export function normalizeMacroInput(
  raw: unknown,
  existing?: Macro,
): Omit<Macro, "id" | "createdAt" | "updatedAt" | "lastRun"> {
  if (!raw || typeof raw !== "object") throw new ValidationError("요청 형식이 올바르지 않아요.");
  const r = { ...(existing ?? {}), ...(raw as Record<string, unknown>) } as Record<string, unknown>;
  const name = str(r.name, 100)?.trim();
  if (!name) throw new ValidationError("매크로 이름을 입력해 주세요.");
  const steps = Array.isArray(r.steps) ? r.steps.map(normalizeStep) : [];
  if (steps.length > 500) throw new ValidationError("단계가 너무 많아요 (최대 500개).");
  let targetUrl = str(r.targetUrl)?.trim() || steps.find((s) => s.type === "navigate")?.value || "";
  if (targetUrl && !/^https?:\/\//i.test(targetUrl)) targetUrl = `https://${targetUrl}`;
  if (!targetUrl) throw new ValidationError("시작 페이지 URL이 필요해요.");
  const variables = normalizeVariables(r.variables);
  const varNames = new Set(variables.map((v) => v.name));
  for (const s of steps) {
    if (s.variable && !varNames.has(s.variable)) {
      variables.push({ name: s.variable, label: s.variable, defaultValue: s.value ?? "" });
      varNames.add(s.variable);
    }
  }
  const status = r.status === "running" || r.status === "error" ? r.status : steps.length > 1 ? "ready" : "draft";
  return {
    name,
    description: str(r.description, 500),
    targetUrl,
    steps,
    variables,
    schedule: normalizeSchedule(r.schedule),
    status,
  };
}
