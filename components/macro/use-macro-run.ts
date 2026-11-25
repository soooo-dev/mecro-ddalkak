"use client";

// 확장 프로그램(웹 매크로) 또는 휴대폰 도우미(앱 매크로)로 매크로를 실행하고,
// 단계별 진행 상태를 화면용으로 바꿔 줍니다.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Macro, MacroRun } from "@/lib/types";
import { extension, onExtensionEvent, type ExtensionEvent } from "@/lib/extension";
import { agent } from "@/lib/agent";
import { isAppMacro, isPhoneMacro } from "@/lib/macro/schedule";
import type { StepState } from "./step-list";

type Progress = Pick<Extract<ExtensionEvent, { type: "RUN_PROGRESS" }>, "runId" | "status" | "stepIndex" | "message">;

export function useMacroRun(macro: Macro) {
  const idle = useCallback(() => macro.steps.map((): StepState => "idle"), [macro.steps]);
  const [states, setStates] = useState<StepState[]>(idle);
  const [run, setRun] = useState<MacroRun | undefined>(macro.lastRun);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback(
    (e: Progress) => {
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
    },
    [macro.steps],
  );

  const app = isAppMacro(macro);

  // 웹 매크로: 확장이 보내는 진행 이벤트
  useEffect(() => {
    if (app) return;
    return onExtensionEvent((e) => {
      if (e.type === "RUN_PROGRESS" && e.macroId === macro.id) apply(e);
    });
  }, [app, macro.id, apply]);

  // 앱 매크로: 도우미에 진행 상황을 물어봅니다 (실행 중일 때 자주, 아닐 때 가끔 — 예약 실행도 보이게).
  const lastSeen = useRef<string>("");
  const phone = isPhoneMacro(macro);
  useEffect(() => {
    if (!app || phone) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const p = await agent.runProgress(macro.id).catch(() => null);
      if (!alive) return;
      const key = p ? `${p.runId}:${p.status}:${p.stepIndex}` : "";
      if (p && key !== lastSeen.current && (p.status === "running" || lastSeen.current.startsWith(p.runId))) apply(p);
      if (p) lastSeen.current = key;
      timer = setTimeout(tick, p?.status === "running" ? 500 : 3000);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [app, phone, macro.id, apply]);

  const start = useCallback(
    async (variables: Record<string, string>) => {
      if (running) return;
      setError(null);
      setStates(idle());
      try {
        if (app) {
          const { runId } = await agent.runMacro(macro, variables);
          lastSeen.current = `${runId}:running:-1`;
          apply({ runId, status: "running", stepIndex: -1 });
        } else {
          await extension.runMacro(macro, variables);
          setRunning(true);
        }
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [macro, running, idle, app, apply],
  );

  return { states, run, running, start, error };
}
