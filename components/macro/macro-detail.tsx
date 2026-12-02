"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Macro, MacroSchedule } from "@/lib/types";
import { extension, useExtension } from "@/lib/extension";
import { macrosApi } from "@/lib/macro/client";
import { scheduledItems } from "@/lib/macro/schedule";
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
import { useMacroRun } from "./use-macro-run";

export function MacroDetail({ macro: initialMacro }: { macro: Macro }) {
  const router = useRouter();
  const ext = useExtension();
  const [macro, setMacro] = useState(initialMacro);
  const { states, run, running, start, error: runError } = useMacroRun(macro);
  const [vars, setVars] = useState<Record<string, string>>(() =>
    Object.fromEntries(macro.variables.map((v) => [v.name, v.defaultValue])),
  );
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const status = running ? "running" : displayStatus(macro);
  const missingSecret = macro.variables.some((v) => v.secret && !vars[v.name]);
  const extReady = ext.state === "ready";

  /** 저장에 성공하면 true. 실패하면 편집 중인 값을 그대로 두고 오류를 보여 줘요. */
  async function saveSchedule(schedule: MacroSchedule): Promise<boolean> {
    setNotice(null);
    let updated: Macro;
    try {
      updated = await macrosApi.update(macro.id, { schedule });
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
      return false;
    }
    setMacro(updated);
    if (!extReady) {
      setNotice({ tone: "ok", text: "저장했어요. 확장 프로그램이 있는 크롬에서 이 페이지를 열면 예약이 걸려요." });
      return true;
    }
    try {
      // 이 매크로의 변수 값(비밀번호 포함)은 확장에만 넘기고 서버에는 저장하지 않아요.
      // 빈 값은 확장에서 무시해서, 비밀번호를 다시 넣지 않아도 전에 넣은 값이 유지돼요.
      const items = scheduledItems(await macrosApi.list()).map((it) =>
        it.macro.id === macro.id ? { ...it, variables: vars } : it,
      );
      const res = await extension.syncSchedules(items);
      const mine = res.scheduled.find((x) => x.macroId === macro.id);
      if (mine) setNotice({ tone: "ok", text: `다음 실행: ${formatDateTime(mine.nextRunAt)}` });
      else if (schedule.enabled) setNotice({ tone: "error", text: "저장했지만 실행할 시각이 이미 지났어요. 날짜와 시간을 확인해 주세요." });
      else setNotice({ tone: "ok", text: "예약 실행을 껐어요." });
    } catch (e) {
      setNotice({ tone: "error", text: `저장했지만 확장 프로그램에 예약을 걸지 못했어요: ${(e as Error).message}` });
    }
    return true;
  }

  async function remove() {
    if (!window.confirm(`'${macro.name}' 매크로를 삭제할까요?`)) return;
    setDeleteError(null);
    try {
      await macrosApi.remove(macro.id);
    } catch (e) {
      setDeleteError(`삭제하지 못했어요: ${(e as Error).message}`);
      return;
    }
    if (extReady) extension.syncSchedules(scheduledItems(await macrosApi.list().catch(() => []))).catch(() => {});
    router.push("/macros");
    router.refresh();
  }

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
          <ExportButton href={macrosApi.scriptUrl(macro.id)} />
          <Button onClick={() => start(vars)} disabled={running || !extReady || missingSecret}>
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
                    <Field
                      key={v.name}
                      label={v.label}
                      htmlFor={`var-${v.name}`}
                      hint={v.secret ? "저장되지 않아요. 예약 실행용으로만 이 브라우저에 보관돼요" : `변수 {${v.name}}`}
                    >
                      <Input
                        id={`var-${v.name}`}
                        type={v.secret ? "password" : "text"}
                        value={vars[v.name] ?? ""}
                        onChange={(e) => setVars((p) => ({ ...p, [v.name]: e.target.value }))}
                      />
                    </Field>
                  ))}
                </div>
              )}
              {ext.state === "missing" && (
                <p className="rounded-xl bg-warning-soft p-3.5 text-sm text-warning">
                  실행하려면 크롬 확장 프로그램이 필요해요.{" "}
                  <Link href="/macros/new" className="underline">
                    설치 방법
                  </Link>
                </p>
              )}
              {runError && <p className="text-sm text-danger">{runError}</p>}
              <LastRun run={run} running={running} />
            </div>
          </Card>

          {/* 예약 실행 */}
          <Card>
            <CardHeader title="예약 실행" />
            <ScheduleEditor initial={macro.schedule} onSave={saveSchedule} />
            {notice && (
              <p className={`px-5 pb-5 text-sm ${notice.tone === "ok" ? "text-success" : "text-danger"}`}>{notice.text}</p>
            )}
            <p className="px-5 pb-5 text-xs text-muted">예약 시각에 크롬이 켜져 있어야 실행돼요.</p>
          </Card>
          <div className="text-right">
            {deleteError && <p className="mb-2 text-sm text-danger">{deleteError}</p>}
            <Button variant="danger" size="sm" onClick={remove}>
              매크로 삭제
            </Button>
          </div>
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
