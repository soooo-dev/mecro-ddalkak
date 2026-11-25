"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import type { Macro, MacroSchedule } from "@/lib/types";
import { macrosApi } from "@/lib/macro/client";
import { describeSchedule, scheduledItems, WEEKDAY_NAMES } from "@/lib/macro/schedule";
import { extension, useExtension, useRunProgress } from "@/lib/extension";
import { ExtensionNotice } from "../_components/ExtensionNotice";
import { StepList } from "../_components/StepList";
import { Badge, Button, Card, Input } from "../_components/ui";

const DEFAULT_SCHEDULE: MacroSchedule = { enabled: true, kind: "weekly", time: "07:00", weekdays: [1] };

export function MacroDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const ext = useExtension();
  const progress = useRunProgress(id);
  const [macro, setMacro] = useState<Macro | null>(null);
  const [steps, setSteps] = useState<Macro["steps"]>([]);
  const [name, setName] = useState("");
  const [vars, setVars] = useState<Record<string, string>>({});
  const [schedule, setSchedule] = useState<MacroSchedule>(DEFAULT_SCHEDULE);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const apply = (m: Macro) => {
    setMacro(m);
    setSteps(m.steps);
    setName(m.name);
    setVars((prev) => Object.fromEntries(m.variables.map((v) => [v.name, prev[v.name] ?? v.defaultValue])));
    if (m.schedule) setSchedule(m.schedule);
  };

  useEffect(() => {
    macrosApi.get(id).then(apply, (e) => setError(e.message));
  }, [id]);

  // 실행이 끝나면 최신 기록을 다시 불러옵니다.
  useEffect(() => {
    if (progress && progress.status !== "running") {
      const t = setTimeout(() => macrosApi.get(id).then(apply).catch(() => {}), 500);
      return () => clearTimeout(t);
    }
  }, [progress, id]);

  if (error && !macro) return <main className="mx-auto max-w-3xl px-4 py-10 text-sm text-red-600">{error}</main>;
  if (!macro) return <main className="mx-auto max-w-3xl px-4 py-10 text-sm text-neutral-500">불러오는 중…</main>;

  const dirty = name !== macro.name || JSON.stringify(steps) !== JSON.stringify(macro.steps);
  const isRunning = progress?.status === "running";
  const missingSecret = macro.variables.some((v) => v.secret && !vars[v.name]);

  const wrap = async (fn: () => Promise<void>) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const saveEdits = () =>
    wrap(async () => {
      apply(await macrosApi.update(macro.id, { name, steps }));
      setNotice("저장했어요.");
    });

  const run = () =>
    wrap(async () => {
      await extension.runMacro({ ...macro, name, steps }, vars);
    });

  const saveSchedule = (next: MacroSchedule) =>
    wrap(async () => {
      const updated = await macrosApi.update(macro.id, { schedule: next });
      apply(updated);
      if (ext.state === "ready") {
        const all = await macrosApi.list();
        const items = scheduledItems(all).map((it) => (it.macro.id === macro.id ? { ...it, variables: vars } : it));
        const res = await extension.syncSchedules(items);
        const mine = res.scheduled.find((s) => s.macroId === macro.id);
        setNotice(mine ? `다음 실행: ${new Date(mine.nextRunAt).toLocaleString("ko-KR")}` : "예약을 껐어요.");
      } else {
        setNotice("예약을 저장했어요. 확장 프로그램이 설치된 브라우저에서 이 페이지를 열면 예약이 걸려요.");
      }
    });

  const remove = () =>
    wrap(async () => {
      if (!window.confirm("이 매크로를 삭제할까요?")) return;
      await macrosApi.remove(macro.id);
      if (ext.state === "ready") extension.syncSchedules(scheduledItems(await macrosApi.list())).catch(() => {});
      router.push("/macros");
    });

  const last = macro.lastRun;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <Link href="/macros" className="text-sm text-neutral-500 hover:text-neutral-900">
        ← 내 매크로
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <input
            className="w-full bg-transparent text-2xl font-bold outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="매크로 이름"
          />
          <p className="truncate text-sm text-neutral-500">{macro.targetUrl}</p>
        </div>
        <Button onClick={run} disabled={ext.state !== "ready" || isRunning || missingSecret}>
          {isRunning ? "실행 중…" : "▶ 지금 실행"}
        </Button>
      </div>

      <ExtensionNotice ext={ext} />

      {/* 실행 상태 */}
      {(progress || last) && (
        <Card className="text-sm">
          {progress ? (
            progress.status === "running" ? (
              <p>
                실행 중 · {Math.max(progress.stepIndex + 1, 0)}/{progress.total} {progress.label && `· ${progress.label}`}
              </p>
            ) : progress.status === "success" ? (
              <p className="text-emerald-700">✓ 완료했어요.</p>
            ) : (
              <p className="text-red-700">
                ✕ {typeof progress.stepIndex === "number" ? `${progress.stepIndex + 1}단계에서 ` : ""}실패: {progress.message}
              </p>
            )
          ) : last ? (
            <p className="flex items-center gap-2">
              최근 실행 {new Date(last.startedAt).toLocaleString("ko-KR")}
              {last.status === "success" && <Badge tone="green">성공</Badge>}
              {last.status === "failed" && <Badge tone="red">실패{last.failedStep !== undefined && ` (${last.failedStep + 1}단계)`}</Badge>}
              {last.message && <span className="text-neutral-500">{last.message}</span>}
            </p>
          ) : null}
        </Card>
      )}

      {/* 변수 */}
      {macro.variables.length > 0 && (
        <Card className="space-y-3">
          <p className="font-semibold">실행할 때 쓸 값</p>
          {macro.variables.map((v) => (
            <label key={v.name} className="block space-y-1">
              <span className="text-sm text-neutral-600">{v.label}</span>
              <Input
                type={v.secret ? "password" : "text"}
                value={vars[v.name] ?? ""}
                placeholder={v.secret ? "저장되지 않아요 (예약 실행용으로만 이 브라우저에 보관)" : ""}
                onChange={(e) => setVars({ ...vars, [v.name]: e.target.value })}
              />
            </label>
          ))}
        </Card>
      )}

      {/* 예약 */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="font-semibold">예약 실행</p>
          <span className="text-sm text-neutral-500">{describeSchedule(macro.schedule)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select
            className="rounded-xl border border-neutral-200 px-3 py-2"
            value={schedule.kind}
            onChange={(e) => setSchedule({ ...schedule, kind: e.target.value as MacroSchedule["kind"] })}
            aria-label="반복"
          >
            <option value="once">한 번</option>
            <option value="daily">매일</option>
            <option value="weekly">매주</option>
          </select>
          {schedule.kind === "once" && (
            <Input type="date" className="w-auto" value={schedule.date ?? ""} onChange={(e) => setSchedule({ ...schedule, date: e.target.value })} />
          )}
          <Input type="time" step={1} className="w-auto" value={schedule.time} onChange={(e) => setSchedule({ ...schedule, time: e.target.value })} />
        </div>
        {schedule.kind === "weekly" && (
          <div className="flex gap-1">
            {WEEKDAY_NAMES.map((d, i) => {
              const on = schedule.weekdays?.includes(i);
              return (
                <button
                  key={d}
                  type="button"
                  className={`h-9 w-9 rounded-full text-sm ${on ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}
                  onClick={() =>
                    setSchedule({
                      ...schedule,
                      weekdays: on ? schedule.weekdays!.filter((x) => x !== i) : [...(schedule.weekdays ?? []), i],
                    })
                  }
                >
                  {d}
                </button>
              );
            })}
          </div>
        )}
        <div className="flex gap-2">
          <Button onClick={() => saveSchedule({ ...schedule, enabled: true })} disabled={missingSecret}>
            예약 저장
          </Button>
          {macro.schedule?.enabled && (
            <Button variant="ghost" onClick={() => saveSchedule({ ...schedule, enabled: false })}>
              예약 끄기
            </Button>
          )}
        </div>
        <p className="text-xs text-neutral-500">예약 시간에 크롬이 켜져 있어야 실행돼요.</p>
      </Card>

      {/* 단계 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="font-semibold">단계 {steps.length}개</p>
          {dirty && <Button onClick={saveEdits}>변경 저장</Button>}
        </div>
        <StepList
          steps={steps}
          onChange={isRunning ? undefined : setSteps}
          activeIndex={isRunning ? progress?.stepIndex : undefined}
          failedIndex={progress?.status === "failed" ? progress.stepIndex : undefined}
        />
      </div>

      {notice && <p className="text-sm text-emerald-700">{notice}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-between border-t border-neutral-200 pt-6">
        <a href={macrosApi.scriptUrl(macro.id)} className="text-sm text-neutral-600 underline hover:text-neutral-900">
          Playwright 스크립트 내보내기
        </a>
        <Button variant="danger" onClick={remove}>
          삭제
        </Button>
      </div>
    </main>
  );
}
