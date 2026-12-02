"use client";

import { useEffect, useState } from "react";
import type { MacroVariable, Step } from "@/lib/types";
import { draftFromRecording, macrosApi } from "@/lib/macro/client";
import { hostOf } from "@/lib/format";
import { Button, LinkButton, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { IconCheck, IconDownload, IconRecord, IconStop } from "@/components/icons";
import { StepIcon } from "@/components/macro/step-icon";
import { useRecorder } from "./use-recorder";
import { StepEditor } from "./step-editor";

const EXTENSION_DOWNLOAD = "/api/extension";

type Phase = "setup" | "recording" | "review" | "saved";
/** 화면에 보이는 단계. install/checking 은 확장 상태에서 저절로 정해져요. */
type ShownPhase = Phase | "install" | "checking";

const STAGES = ["확장 설치", "시작 페이지", "녹화", "확인 · 저장"];
const stageOf = (p: ShownPhase) =>
  p === "install" || p === "checking" ? 0 : p === "setup" ? 1 : p === "recording" ? 2 : 3;

export function RecordFlow() {
  const ext = useRecorder();
  const [phase, setPhase] = useState<Phase>("setup");
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [variables, setVariables] = useState<MacroVariable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  // 녹화가 끝나면(웹앱 버튼, 녹화 탭의 '완료', 확장 팝업 어디서든) 확인 화면으로 넘어갑니다.
  useEffect(() => {
    if (!ext.finished) return;
    const draft = draftFromRecording(ext.finished);
    /* eslint-disable react-hooks/set-state-in-effect -- 확장에서 받은 녹화 결과로 한 번 전환 */
    setSteps(draft.steps ?? []);
    setVariables(draft.variables ?? []);
    setUrl((u) => u || ext.finished!.startUrl);
    setName((n) => n || draft.name || "");
    setPhase("review");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [ext.finished]);

  // 다른 탭에서 이미 녹화 중이면 녹화 화면을 보여 줍니다.
  // 확장이 이미 설치돼 있으면 설치 단계를 건너뛰고, 설치되는 순간 주소 입력으로 넘어가요.
  const shownPhase: ShownPhase =
    phase !== "setup"
      ? phase
      : ext.recordingNow
        ? "recording"
        : ext.installed === null
          ? "checking"
          : ext.installed === false
            ? "install"
            : "setup";

  const validUrl = /^https?:\/\/[^\s/]+/.test(url.trim());

  async function begin() {
    setError(null);
    try {
      await ext.startRecording(url.trim());
      setPhase("recording");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function finishRecording() {
    try {
      await ext.stopRecording();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function cancelRecording() {
    await ext.cancelRecording().catch(() => {});
    setPhase("setup");
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const macro = await macrosApi.create({ name: name.trim(), targetUrl: url.trim(), steps, variables });
      await ext.clear();
      setSavedId(macro.id);
      setPhase("saved");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function restart() {
    await ext.clear();
    setSteps([]);
    setVariables([]);
    setPhase("setup");
  }

  return (
    <div>
      <Stepper current={stageOf(shownPhase)} done={shownPhase === "saved"} />

      {error && <p className="mt-6 rounded-xl bg-danger-soft p-3.5 text-sm text-danger">{error}</p>}

      {shownPhase === "checking" && (
        <p className="mt-16 flex items-center justify-center gap-2 text-sm text-muted">
          <span className="size-2 animate-rec rounded-full bg-accent" />
          녹화 프로그램을 확인하는 중…
        </p>
      )}

      {shownPhase === "install" && (
        <section className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">녹화 프로그램을 먼저 설치해 주세요</h1>
          <p className="mt-1.5 text-sm text-muted">
            크롬 확장 프로그램이에요. 내 브라우저에서 녹화해서 로그인 정보가 밖으로 나가지 않아요. 한 번만 설치하면 돼요.
          </p>
          <ExtensionSetup />
        </section>
      )}

      {shownPhase === "setup" && (
        <section className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">어디서 시작할까요?</h1>
          <p className="mt-1.5 text-sm text-muted">
            예약을 시작하는 페이지 주소를 넣고 녹화를 시작하세요. 새 탭이 열리면 평소처럼 예약하면 돼요.
          </p>
          {ext.installed && ext.justInstalled && (
            <p className="mt-6 flex items-center gap-2 rounded-xl bg-success-soft p-3.5 text-sm text-success">
              <IconCheck size={16} />
              녹화 프로그램이 연결됐어요. 이제 녹화를 시작할 수 있어요.
            </p>
          )}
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
              <Button variant="record" size="lg" disabled={!validUrl || ext.installed !== true} onClick={begin}>
                <IconRecord size={12} />
                녹화 시작
              </Button>
            </div>
          </Card>
          <Tips />
        </section>
      )}

      {shownPhase === "recording" && (
        <Recording url={url.trim()} captured={ext.captured} onStop={finishRecording} onCancel={cancelRecording} />
      )}

      {shownPhase === "review" && (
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
            <Button variant="ghost" onClick={restart}>
              다시 녹화
            </Button>
            <Button size="lg" disabled={steps.length === 0 || !name.trim() || saving} onClick={save}>
              <IconCheck size={16} />
              {saving ? "저장 중…" : "매크로 저장"}
            </Button>
          </div>
        </section>
      )}

      {shownPhase === "saved" && (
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
            <LinkButton href={`/macros/${savedId}`}>예약 실행 설정하기</LinkButton>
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
            {/* 좁은 화면에서는 지금 단계 이름만 보여 줘요 */}
            <span className={`whitespace-nowrap ${active ? "font-medium" : "hidden text-muted sm:inline"}`}>{label}</span>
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

/** 녹화 준비 화면 위에 뜨는 확장 프로그램 설치 안내. 설치되면 자동으로 사라져요. */
function ExtensionSetup() {
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const isChromium = typeof navigator !== "undefined" && /Chrome|Chromium|Edg\//.test(navigator.userAgent);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText("chrome://extensions");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const steps = [
    {
      title: "녹화 프로그램 받기",
      body: "받은 zip 파일의 압축을 풀어 주세요. ddalkak-extension 폴더가 생겨요.",
      action: (
        <a
          href={EXTENSION_DOWNLOAD}
          download
          onClick={() => setDownloaded(true)}
          className={buttonClass(downloaded ? "secondary" : "primary", "sm", "mt-2.5")}
        >
          <IconDownload size={15} />
          {downloaded ? "다시 받기" : "확장 프로그램 받기 (.zip)"}
        </a>
      ),
    },
    {
      title: "크롬 확장 프로그램 화면 열기",
      body: "새 탭 주소창에 아래 주소를 붙여 넣고, 오른쪽 위 '개발자 모드'를 켜 주세요.",
      action: (
        <button type="button" onClick={copy} className={buttonClass("secondary", "sm", "mt-2.5 font-mono")}>
          chrome://extensions
          <span className="font-sans text-xs text-muted">{copied ? "복사됨" : "복사"}</span>
        </button>
      ),
    },
    {
      title: "폴더 불러오기",
      body: "'압축해제된 확장 프로그램을 로드합니다'를 누르고 ddalkak-extension 폴더를 골라 주세요.",
    },
  ];

  return (
    <Card className="mt-6 p-6">
      {!isChromium && (
        <p className="mb-5 rounded-xl bg-danger-soft p-3 text-sm text-danger">
          지금 브라우저에서는 설치할 수 없어요. 크롬이나 엣지로 이 페이지를 열어 주세요.
        </p>
      )}
      <ol className="space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-semibold">
              {i === 0 && downloaded ? <IconCheck size={14} /> : i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{s.title}</p>
              <p className="mt-0.5 text-sm text-muted">{s.body}</p>
              {s.action}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-sm text-muted">
        <span className="size-2 animate-rec rounded-full bg-accent" />
        설치를 기다리는 중이에요. 설치되면 주소 입력 단계로 자동으로 넘어가요.
      </p>
    </Card>
  );
}

function Recording({
  url,
  captured,
  onStop,
  onCancel,
}: {
  url: string;
  captured: Step[];
  onStop: () => void;
  onCancel: () => void;
}) {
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
        녹화 탭 오른쪽 아래의 &lsquo;완료&rsquo;로도 끝낼 수 있어요.{" "}
        <button type="button" onClick={onCancel} className="underline">
          녹화 취소
        </button>
      </p>
    </section>
  );
}
