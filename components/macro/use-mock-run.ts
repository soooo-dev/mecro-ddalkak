"use client";

// 실행 시뮬레이션. 엔진이 붙으면 lib/extension.ts 의 runMacro(macro) 로 교체하세요.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Macro, MacroRun } from "@/lib/types";
import type { StepState } from "./step-list";

export function useMockRun(macro: Macro) {
  const [states, setStates] = useState<StepState[]>(() => macro.steps.map(() => "idle"));
  const [run, setRun] = useState<MacroRun | undefined>(macro.lastRun);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const start = useCallback(() => {
    if (running) return;
    const startedAt = new Date().toISOString();
    setRunning(true);
    setRun({ id: `run-${Date.now()}`, startedAt, status: "running" });
    let i = 0;
    const tick = () => {
      setStates(macro.steps.map((_, j) => (j < i ? "done" : j === i ? "active" : "idle")));
      if (i >= macro.steps.length) {
        setRunning(false);
        setRun({
          id: `run-${Date.now()}`,
          startedAt,
          finishedAt: new Date().toISOString(),
          status: "success",
          message: "모든 단계를 완료했어요",
        });
        return;
      }
      i += 1;
      timer.current = setTimeout(tick, 650);
    };
    tick();
  }, [macro.steps, running]);

  const reset = useCallback(() => setStates(macro.steps.map(() => "idle")), [macro.steps]);

  return { states, run, running, start, reset };
}
