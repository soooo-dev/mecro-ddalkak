"use client";

// 확장 프로그램으로 매크로를 실행하고, 단계별 진행 상태를 화면용으로 바꿔 줍니다.
import { useCallback, useEffect, useState } from "react";
import type { Macro, MacroRun } from "@/lib/types";
import { extension, onExtensionEvent } from "@/lib/extension";
import type { StepState } from "./step-list";

export function useMacroRun(macro: Macro) {
  const idle = useCallback(() => macro.steps.map((): StepState => "idle"), [macro.steps]);
  const [states, setStates] = useState<StepState[]>(idle);
  const [run, setRun] = useState<MacroRun | undefined>(macro.lastRun);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      onExtensionEvent((e) => {
        if (e.type !== "RUN_PROGRESS" || e.macroId !== macro.id) return;
        const i = e.stepIndex;
        if (e.status === "running") {
          setRunning(true);
          setRun((prev) => (prev?.id === e.runId ? prev : { id: e.runId, startedAt: new Date().toISOString(), status: "running" }));
          setStates(macro.steps.map((_, j) => (j < i ? "done" : j === i ? "active" : "idle")));
          return;
        }
        setRunning(false);
        setStates(macro.steps.map((_, j) => (e.status === "success" || j < i ? "done" : j === i ? "failed" : "idle")));
        setRun((prev) => ({
          id: e.runId,
          startedAt: prev?.startedAt ?? new Date().toISOString(),
          finishedAt: new Date().toISOString(),
          status: e.status,
          failedStep: e.status === "failed" ? i : undefined,
          message: e.status === "success" ? "모든 단계를 완료했어요" : e.message,
        }));
      }),
    [macro.id, macro.steps],
  );

  const start = useCallback(
    async (variables: Record<string, string>) => {
      if (running) return;
      setError(null);
      setStates(idle());
      try {
        await extension.runMacro(macro, variables);
        setRunning(true);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [macro, running, idle],
  );

  return { states, run, running, start, error };
}
