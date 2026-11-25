"use client";

import { useState } from "react";
import type { Macro } from "@/lib/types";
import { displayStatus, formatDateTime, hostOf } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { IconAlert, IconCheck, IconPlay } from "@/components/icons";
import { StatusBadge } from "./status-badge";
import { MacroIcon } from "./macro-icon";
import { StepList } from "./step-list";
import { ScheduleEditor } from "./schedule-editor";
import { ExportButton } from "./export-button";
import { useMockRun } from "./use-mock-run";

export function MacroDetail({ macro }: { macro: Macro }) {
  const { states, run, running, start } = useMockRun(macro);
  const [vars, setVars] = useState<Record<string, string>>(() =>
    Object.fromEntries(macro.variables.map((v) => [v.name, v.defaultValue])),
  );
  const status = running ? "running" : displayStatus(macro);

  return (
    <>
      {/* 헤더 */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <MacroIcon name={macro.name} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{macro.name}</h1>
              <StatusBadge status={status} />
            </div>
            <a
              href={macro.targetUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-sm text-muted hover:text-accent"
            >
              {hostOf(macro.targetUrl)} ↗
            </a>
            {macro.description && <p className="mt-2 max-w-xl text-sm text-muted">{macro.description}</p>}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <ExportButton macro={macro} />
          <Button onClick={start} disabled={running}>
            <IconPlay size={14} />
            {running ? "실행 중…" : "지금 실행"}
          </Button>
        </div>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_340px]">
        {/* 단계 */}
        <Card className="self-start">
          <CardHeader title="단계" description={`녹화된 동작 ${macro.steps.length}개를 순서대로 실행해요`} />
          <div className="py-2">
            <StepList steps={macro.steps} states={states} />
          </div>
        </Card>

        <div className="space-y-5">
          {/* 실행 */}
          <Card>
            <CardHeader title="실행" />
            <div className="space-y-4 p-5">
              {macro.variables.length > 0 && (
                <div className="space-y-3">
                  {macro.variables.map((v) => (
                    <Field key={v.name} label={v.label} htmlFor={`var-${v.name}`} hint={`변수 {${v.name}}`}>
                      <Input
                        id={`var-${v.name}`}
                        value={vars[v.name] ?? ""}
                        onChange={(e) => setVars((p) => ({ ...p, [v.name]: e.target.value }))}
                      />
                    </Field>
                  ))}
                </div>
              )}
              <LastRun run={run} running={running} />
            </div>
          </Card>

          {/* 예약 실행 */}
          <Card>
            <CardHeader title="예약 실행" />
            <ScheduleEditor initial={macro.schedule} />
          </Card>
        </div>
      </div>
    </>
  );
}

function LastRun({ run, running }: { run: Macro["lastRun"]; running: boolean }) {
  if (!run) return <p className="text-sm text-muted">아직 실행한 적이 없어요.</p>;
  const failed = run.status === "failed";
  const box = running
    ? "bg-warning-soft text-warning"
    : failed
      ? "bg-danger-soft text-danger"
      : "bg-success-soft text-success";
  return (
    <div className={`flex gap-3 rounded-xl p-3.5 ${box}`}>
      <span className="mt-0.5">
        {running ? (
          <span className="block size-2.5 translate-y-1 animate-rec rounded-full bg-current" />
        ) : failed ? (
          <IconAlert size={16} />
        ) : (
          <IconCheck size={16} />
        )}
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-medium">
          {running ? "실행 중" : failed ? "마지막 실행 실패" : "마지막 실행 성공"}
        </p>
        <p className="mt-0.5 opacity-80">
          {formatDateTime(run.startedAt)}
          {!running && run.message ? ` · ${run.message}` : ""}
          {failed && run.failedStep !== undefined ? ` (${run.failedStep + 1}단계)` : ""}
        </p>
      </div>
    </div>
  );
}
