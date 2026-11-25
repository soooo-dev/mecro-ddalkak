import type { Step } from "@/lib/types";
import { STEP_TYPE_LABEL } from "@/lib/format";
import { StepIcon } from "./step-icon";
import { IconCheck, IconX } from "@/components/icons";

export type StepState = "idle" | "active" | "done" | "failed";

/** 단계 값 요약 (비밀번호 등은 가림) */
export function stepValue(step: Step): string | undefined {
  if (step.type === "wait") return step.waitMs ? `${(step.waitMs / 1000).toFixed(1)}초` : undefined;
  if (step.type === "launch") return step.value;
  if ((step.type === "tap" || step.type === "longpress") && !step.selector && step.point) return "위치로 누르기";
  if (!step.value) return undefined;
  if (/비밀번호|password/i.test(step.label + (step.selector ?? ""))) return "••••••••";
  return step.value;
}

export function StepList({ steps, states }: { steps: Step[]; states?: StepState[] }) {
  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const state = states?.[i] ?? "idle";
        const value = stepValue(step);
        return (
          <li key={step.id} className="relative flex gap-3.5 px-5 py-3">
            {i < steps.length - 1 && (
              <span className="absolute top-11 bottom-0 left-[37px] w-px bg-border" aria-hidden="true" />
            )}
            <span
              className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full border text-xs transition-colors ${
                state === "done"
                  ? "border-success bg-success text-white"
                  : state === "failed"
                    ? "border-danger bg-danger text-white"
                    : state === "active"
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-muted"
              }`}
            >
              {state === "done" ? (
                <IconCheck size={15} />
              ) : state === "failed" ? (
                <IconX size={15} />
              ) : state === "active" ? (
                <span className="size-2 animate-rec rounded-full bg-accent" />
              ) : (
                <StepIcon type={step.type} size={15} />
              )}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-xs font-medium text-muted tabular-nums">{i + 1}</span>
                <span className="text-sm font-medium">{step.label}</span>
                {step.variable && (
                  <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] text-accent">
                    {`{${step.variable}}`}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
                <span>{STEP_TYPE_LABEL[step.type]}</span>
                {value && <span className="truncate">{value}</span>}
                {step.selector && <code className="truncate font-mono text-[11px] opacity-80">{step.selector}</code>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
