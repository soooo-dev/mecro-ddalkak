"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { MacroVariable, Step } from "@/lib/types";
import { hostOf } from "@/lib/format";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { IconCheck, IconPuzzle, IconRecord, IconStop } from "@/components/icons";
import { StepIcon } from "@/components/macro/step-icon";
import { useMockExtension } from "./use-mock-extension";
import { StepEditor } from "./step-editor";

type Phase = "setup" | "install" | "recording" | "review" | "saved";

const STAGES = ["시작 페이지", "녹화", "확인 · 저장"];
const stageOf = (p: Phase) => (p === "setup" || p === "install" ? 0 : p === "recording" ? 1 : 2);

export function RecordFlow() {
  const ext = useMockExtension();
  const [phase, setPhase] = useState<Phase>("setup");
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [variables, setVariables] = useState<MacroVariable[]>([]);

  // 확장 프로그램이 녹화를 마치고 ?import=1 로 돌려보낸 경우
  useEffect(() => {
    if (ext.importRequested) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 가져온 녹화 결과로 한 번 전환
      setSteps(ext.importedSteps);
      setPhase("review");
    }
  }, [ext.importRequested, ext.importedSteps]);

  const validUrl = /^https?:\/\/\S+\.\S+/.test(url.trim());

  function begin() {
    if (!ext.installed) return setPhase("install");
    ext.startRecording(url.trim());
    setPhase("recording");
  }

  function finishRecording() {
    ext.stopRecording();
    setSteps(ext.captured);
    setPhase("review");
  }

  return (
    <div>
      <Stepper current={stageOf(phase)} done={phase === "saved"} />

      {phase === "setup" && (
        <section className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">어디서 시작할까요?</h1>
          <p className="mt-1.5 text-sm text-muted">
            예약을 시작하는 페이지 주소를 넣고 녹화를 시작하세요. 새 탭이 열리면 평소처럼 예약하면 돼요.
          </p>
          <Card className="mt-6 space-y-5 p-6">
            <Field label="시작 페이지 주소" htmlFor="url" hint="로그인 페이지나 예약 페이지 주소를 넣어 주세요">
              <Input
                id="url"
                type="url"
                inputMode="url"
                placeholder="https://booking.example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                autoFocus
              />
            </Field>
            <Field label="매크로 이름" htmlFor="name" hint="나중에 바꿀 수 있어요">
              <Input
                id="name"
                placeholder="예: 목요일 저녁 필라테스 예약"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
              <p className="text-xs text-muted">비밀번호는 내 브라우저에만 저장돼요.</p>
              <Button variant="record" size="lg" disabled={!validUrl} onClick={begin}>
                <IconRecord size={12} />
                녹화 시작
              </Button>
            </div>
          </Card>
          <Tips />
        </section>
      )}

      {phase === "install" && (
        <InstallGuide
          onRecheck={() => {
            ext.recheck();
            setPhase("setup");
          }}
          onBack={() => setPhase("setup")}
        />
      )}

      {phase === "recording" && (
        <Recording url={url.trim()} captured={ext.captured} onStop={finishRecording} />
      )}

      {phase === "review" && (
        <section className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">녹화된 단계를 확인하세요</h1>
          <p className="mt-1.5 text-sm text-muted">
            이름을 다듬고, 필요 없는 단계는 지우세요. 날짜나 강사처럼 매번 바뀌는 값은 변수로 지정하면 실행할 때
            바꿀 수 있어요.
          </p>
          <Card className="mt-6 p-6">
            <Field label="매크로 이름" htmlFor="name2">
              <Input
                id="name2"
                placeholder="예: 목요일 저녁 필라테스 예약"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
          </Card>
          <StepEditor steps={steps} onChange={setSteps} variables={variables} onVariablesChange={setVariables} />
          <div className="sticky bottom-0 mt-6 flex items-center justify-between gap-3 border-t border-border bg-bg/90 py-4 backdrop-blur">
            <Button variant="ghost" onClick={() => setPhase("setup")}>
              다시 녹화
            </Button>
            <Button size="lg" disabled={steps.length === 0 || !name.trim()} onClick={() => setPhase("saved")}>
              <IconCheck size={16} />
              매크로 저장
            </Button>
          </div>
        </section>
      )}

      {phase === "saved" && (
        <section className="mt-16 flex flex-col items-center text-center">
          <span className="grid size-16 place-items-center rounded-full bg-success-soft text-success">
            <IconCheck size={28} />
          </span>
          <h1 className="mt-6 text-2xl font-bold tracking-tight">매크로를 만들었어요</h1>
          <p className="mt-2 text-sm text-muted">
            <b className="text-fg">{name}</b> · {steps.length}단계
            {variables.length > 0 && ` · 변수 ${variables.length}개`}
          </p>
          <div className="mt-8 flex gap-3">
            <LinkButton href="/macros" variant="secondary">
              내 매크로
            </LinkButton>
            {/* 목업: 저장 API가 붙으면 새 매크로의 상세 페이지로 이동 */}
            <LinkButton href="/macros/pilates-thu">예약 실행 설정하기</LinkButton>
          </div>
        </section>
      )}
    </div>
  );
}

function Stepper({ current, done }: { current: number; done: boolean }) {
  return (
    <ol className="flex items-center gap-2 text-sm">
      {STAGES.map((label, i) => {
        const complete = done || i < current;
        const active = !done && i === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                complete ? "bg-accent text-accent-fg" : active ? "bg-fg text-bg" : "bg-surface-2 text-muted"
              }`}
            >
              {complete ? <IconCheck size={13} /> : i + 1}
            </span>
            <span className={`whitespace-nowrap ${active ? "font-medium" : "text-muted"}`}>{label}</span>
            {i < STAGES.length - 1 && <span className="mx-1 h-px flex-1 bg-border" />}
          </li>
        );
      })}
    </ol>
  );
}

function Tips() {
  const tips = [
    "녹화 중에는 예약에 꼭 필요한 동작만 해 주세요.",
    "로그인부터 녹화하면 로그인이 풀려도 매크로가 다시 로그인해요.",
    "날짜, 시간처럼 매번 바뀌는 값은 녹화 후 변수로 바꿀 수 있어요.",
  ];
  return (
    <ul className="mt-6 space-y-2 px-1">
      {tips.map((t) => (
        <li key={t} className="flex gap-2 text-sm text-muted">
          <IconCheck size={15} className="mt-0.5 shrink-0 text-accent" />
          {t}
        </li>
      ))}
    </ul>
  );
}

function InstallGuide({ onRecheck, onBack }: { onRecheck: () => void; onBack: () => void }) {
  const steps = [
    { title: "확장 프로그램 설치", body: "Chrome 웹 스토어에서 '매크로 딸깍 레코더'를 추가해요." },
    { title: "툴바에 고정", body: "퍼즐 아이콘을 눌러 딸깍 아이콘을 고정하면 녹화 상태를 볼 수 있어요." },
    { title: "이 페이지로 돌아오기", body: "설치를 마치고 아래 버튼을 누르면 바로 녹화를 시작할 수 있어요." },
  ];
  return (
    <section className="mt-10">
      <Card className="p-6 sm:p-8">
        <span className="grid size-12 place-items-center rounded-xl bg-warning-soft text-warning">
          <IconPuzzle size={22} />
        </span>
        <h1 className="mt-5 text-xl font-bold tracking-tight">녹화하려면 확장 프로그램이 필요해요</h1>
        <p className="mt-1.5 text-sm text-muted">
          내 브라우저에서 녹화하기 때문에 로그인 정보가 외부로 나가지 않아요. 한 번만 설치하면 돼요.
        </p>
        <ol className="mt-6 space-y-4">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-semibold">
                {i + 1}
              </span>
              <div>
                <p className="text-sm font-medium">{s.title}</p>
                <p className="mt-0.5 text-sm text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onBack}>
            돌아가기
          </Button>
          <Button variant="secondary" onClick={onRecheck}>
            설치했어요
          </Button>
          <LinkButton href="#" variant="primary">
            Chrome에 추가하기
          </LinkButton>
        </div>
      </Card>
    </section>
  );
}

function Recording({ url, captured, onStop }: { url: string; captured: Step[]; onStop: () => void }) {
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="size-2.5 animate-rec rounded-full bg-danger" />
            <h1 className="text-2xl font-bold tracking-tight">녹화 중</h1>
          </div>
          <p className="mt-1.5 text-sm text-muted">
            새 탭의 <b className="text-fg">{hostOf(url)}</b>에서 평소처럼 예약해 주세요. 끝나면 녹화를 멈추세요.
          </p>
        </div>
        <Button variant="record" size="lg" onClick={onStop}>
          <IconStop size={14} />
          녹화 끝내기
        </Button>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-3 text-sm">
          <span className="font-medium">기록된 동작</span>
          <span className="tabular-nums text-muted">{captured.length}개</span>
        </div>
        <ol className="divide-y divide-border">
          {captured.map((s, i) => (
            <li key={s.id} className="flex animate-step-in items-center gap-3 px-5 py-3">
              <span className="grid size-7 place-items-center rounded-full bg-surface-2 text-muted">
                <StepIcon type={s.type} size={14} />
              </span>
              <span className="flex-1 text-sm">{s.label}</span>
              <span className="text-xs text-muted tabular-nums">{i + 1}</span>
            </li>
          ))}
          <li className="flex items-center gap-3 px-5 py-3 text-sm text-muted">
            <span className="grid size-7 place-items-center">
              <span className="size-1.5 animate-rec rounded-full bg-muted" />
            </span>
            다음 동작을 기다리는 중…
          </li>
        </ol>
      </Card>
      <p className="mt-4 text-center text-xs text-muted">
        탭을 닫아도 녹화는 유지돼요. <Link href="/macros" className="underline">녹화 취소</Link>
      </p>
    </section>
  );
}
