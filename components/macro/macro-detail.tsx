"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Macro, MacroSchedule } from "@/lib/types";
import { extension, useExtension } from "@/lib/extension";
import { agent, useAgent } from "@/lib/agent";
import { macrosApi } from "@/lib/macro/client";
import { isAppMacro, isPhoneMacro, scheduledItems } from "@/lib/macro/schedule";
import { displayStatus, formatDateTime, hostOf } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { IconAlert, IconCheck, IconPhone, IconPlay } from "@/components/icons";
import { StatusBadge } from "./status-badge";
import { MacroIcon } from "./macro-icon";
import { StepList } from "./step-list";
import { ScheduleEditor } from "./schedule-editor";
import { ExportButton } from "./export-button";
import { useMacroRun } from "./use-macro-run";

export function MacroDetail({ macro: initialMacro }: { macro: Macro }) {
  const router = useRouter();
  const ext = useExtension();
  const ag = useAgent(4000);
  const [macro, setMacro] = useState(initialMacro);
  const app = isAppMacro(macro);
  /** 휴대폰 도우미 앱이 직접 실행·예약하는 매크로 */
  const phone = isPhoneMacro(macro);
  const { states, run, running, start, error: runError } = useMacroRun(macro);
  const [vars, setVars] = useState<Record<string, string>>(() =>
    Object.fromEntries(macro.variables.map((v) => [v.name, v.defaultValue])),
  );
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const status = running ? "running" : displayStatus(macro);
  const missingSecret = macro.variables.some((v) => v.secret && !vars[v.name]);
  const extReady = ext.state === "ready";
  const phoneReady = ag.state === "ready" && ag.devices.some((d) => d.state === "device");
  const runnerReady = app ? phoneReady : extReady;

  async function saveSchedule(schedule: MacroSchedule) {
    setNotice(null);
    try {
      const updated = await macrosApi.update(macro.id, { schedule });
      setMacro(updated);
      if (phone) {
        setNotice({ tone: "ok", text: "저장했어요. 휴대폰에서 딸깍 도우미 앱을 열면 바로, 아니면 30분 안에 예약이 걸려요." });
        return;
      }
      if (app) {
        if (ag.state !== "ready") {
          setNotice({ tone: "ok", text: "저장했어요. 휴대폰 도우미를 켜고 이 페이지를 열면 예약이 걸려요." });
          return;
        }
        // 변수 값(비밀번호 포함)은 내 PC 의 도우미에만 넘기고 서버에는 저장하지 않아요.
        const items = scheduledItems(await macrosApi.list(), "android").map((it) =>
          it.macro.id === macro.id ? { ...it, variables: vars } : it,
        );
        const res = await agent.syncSchedules(items);
        const mine = res.scheduled.find((x) => x.macroId === macro.id);
        setNotice({ tone: "ok", text: mine ? `다음 실행: ${formatDateTime(mine.nextRunAt)}` : "예약 실행을 껐어요." });
        return;
      }
      if (!extReady) {
        setNotice({ tone: "ok", text: "저장했어요. 확장 프로그램이 있는 크롬에서 이 페이지를 열면 예약이 걸려요." });
        return;
      }
      // 이 매크로의 변수 값(비밀번호 포함)은 확장에만 넘기고 서버에는 저장하지 않아요.
      const items = scheduledItems(await macrosApi.list(), "web").map((it) =>
        it.macro.id === macro.id ? { ...it, variables: vars } : it,
      );
      const res = await extension.syncSchedules(items);
      const mine = res.scheduled.find((x) => x.macroId === macro.id);
      setNotice({ tone: "ok", text: mine ? `다음 실행: ${formatDateTime(mine.nextRunAt)}` : "예약 실행을 껐어요." });
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    }
  }

  async function remove() {
    if (!window.confirm(`'${macro.name}' 매크로를 삭제할까요?`)) return;
    await macrosApi.remove(macro.id);
    const rest = await macrosApi.list();
    if (extReady) extension.syncSchedules(scheduledItems(rest, "web")).catch(() => {});
    if (ag.state === "ready") agent.syncSchedules(scheduledItems(rest, "android")).catch(() => {});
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
            {app ? (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                <IconPhone size={14} />
                휴대폰 앱 · {hostOf(macro.targetUrl)}
              </p>
            ) : (
              <a
                href={macro.targetUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block text-sm text-muted hover:text-accent"
              >
                {hostOf(macro.targetUrl)} ↗
              </a>
            )}
            {macro.description && <p className="mt-2 max-w-xl text-sm text-muted">{macro.description}</p>}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {!app && <ExportButton macro={macro} onExport={(m) => (window.location.href = macrosApi.scriptUrl(m.id))} />}
          {!phone && (
            <Button onClick={() => start(vars)} disabled={running || !runnerReady || missingSecret}>
              <IconPlay size={14} />
              {running ? "실행 중…" : "지금 실행"}
            </Button>
          )}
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
              {phone && (
                <p className="rounded-xl bg-accent-soft p-3.5 text-sm text-accent">
                  이 매크로는 휴대폰의 딸깍 도우미 앱에서 실행해요. 앱의 &lsquo;내 앱 매크로&rsquo;에서 실행을 누르면 되고,
                  비밀번호도 거기서 입력해요. 실행 결과는 여기에도 남아요.
                </p>
              )}
              {!phone && macro.variables.length > 0 && (
                <div className="space-y-3">
                  {macro.variables.map((v) => (
                    <Field
                      key={v.name}
                      label={v.label}
                      htmlFor={`var-${v.name}`}
                      hint={
                        v.secret
                          ? app
                            ? "저장되지 않아요. 예약 실행용으로만 내 PC의 도우미에 보관돼요"
                            : "저장되지 않아요. 예약 실행용으로만 이 브라우저에 보관돼요"
                          : `변수 {${v.name}}`
                      }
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
              {app && !phone && ag.state === "missing" && (
                <p className="rounded-xl bg-warning-soft p-3.5 text-sm text-warning">
                  실행하려면 PC에서 휴대폰 도우미를 켜 주세요.{" "}
                  <Link href="/macros/new?type=app" className="underline">
                    켜는 방법
                  </Link>
                </p>
              )}
              {app && !phone && ag.state === "ready" && !phoneReady && (
                <p className="rounded-xl bg-warning-soft p-3.5 text-sm text-warning">
                  휴대폰이 연결돼 있지 않아요. USB로 연결하고 휴대폰에서 &lsquo;USB 디버깅 허용&rsquo;을 눌러 주세요.
                </p>
              )}
              {!app && ext.state === "missing" && (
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
            <p className="px-5 pb-5 text-xs text-muted">
              {phone
                ? "예약 시각에 휴대폰이 켜져 있고 잠금이 풀려 있어야 실행돼요. 비밀번호가 필요하면 휴대폰 앱에서 한 번 실행하며 '이 휴대폰에 저장'을 켜 주세요."
                : app
                ? "예약 시각에 PC의 휴대폰 도우미가 켜져 있고 휴대폰이 연결돼 있어야 실행돼요."
                : "예약 시각에 크롬이 켜져 있어야 실행돼요."}
            </p>
          </Card>
          <div className="text-right">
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
