"use client";

// 휴대폰 앱 매크로 녹화: PC 의 휴대폰 도우미(agent/)가 연결된 안드로이드 휴대폰의 조작을 기록해요.
import { useEffect, useMemo, useState } from "react";
import type { MacroVariable, Step } from "@/lib/types";
import { agent, useAgent, type AgentState } from "@/lib/agent";
import { macrosApi } from "@/lib/macro/client";
import { Button, LinkButton, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { IconCheck, IconDownload, IconPhone, IconRecord, IconStop } from "@/components/icons";
import { StepIcon } from "@/components/macro/step-icon";
import { StepEditor } from "./step-editor";

type Phase = "setup" | "recording" | "review" | "saved";
type ShownPhase = Phase | "install" | "checking";

const STAGES = ["도우미 켜기", "앱 고르기", "녹화", "확인 · 저장"];
const stageOf = (p: ShownPhase) =>
  p === "install" || p === "checking" ? 0 : p === "setup" ? 1 : p === "recording" ? 2 : 3;

function variablesFor(steps: Step[]): MacroVariable[] {
  return steps.some((s) => s.variable === "비밀번호")
    ? [{ name: "비밀번호", label: "비밀번호", defaultValue: "", secret: true }]
    : [];
}

export function AppRecordFlow() {
  const ag = useAgent();
  const [phase, setPhase] = useState<Phase>("setup");
  const [serial, setSerial] = useState("");
  const [pkg, setPkg] = useState("");
  const [name, setName] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [variables, setVariables] = useState<MacroVariable[]>([]);
  const [captured, setCaptured] = useState<Step[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const ready = ag.state === "ready";
  const online = ready ? ag.devices.filter((d) => d.state === "device") : [];

  // 도우미에 저장하지 않은 녹화가 있거나 이미 녹화 중이면 이어서 보여 줍니다.
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    agent
      .record()
      .then((r) => {
        if (!alive) return;
        if (r.state === "recording") {
          setPkg(r.package ?? "");
          setCaptured(r.steps);
          setPhase((p) => (p === "setup" ? "recording" : p));
        } else if (r.state === "finished" && r.recording && r.recording.steps.length > 1) {
          setPkg(r.recording.package);
          setSteps(r.recording.steps);
          setVariables(variablesFor(r.recording.steps));
          setName((n) => n || `${r.recording!.package.split(".").pop()} 매크로`);
          setPhase((p) => (p === "setup" ? "review" : p));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready]);

  // 녹화 중에는 기록된 단계를 계속 받아 옵니다.
  useEffect(() => {
    if (phase !== "recording") return;
    const t = setInterval(() => {
      agent
        .record()
        .then((r) => setCaptured(r.steps))
        .catch(() => {});
    }, 700);
    return () => clearInterval(t);
  }, [phase]);

  const shownPhase: ShownPhase =
    phase !== "setup" ? phase : ag.state === "checking" ? "checking" : ag.state === "missing" ? "install" : "setup";

  async function begin() {
    setError(null);
    setBusy(true);
    try {
      const r = await agent.startRecording({ serial: serial || undefined, package: pkg || undefined });
      setPkg(r.package);
      setCaptured(r.steps);
      setName((n) => n || `${r.package.split(".").pop()} 매크로`);
      setPhase("recording");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setBusy(true);
    try {
      const rec = await agent.stopRecording();
      const s = rec?.steps ?? [];
      setSteps(s);
      setVariables(variablesFor(s));
      setPhase("review");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    await agent.cancelRecording().catch(() => {});
    setCaptured([]);
    setPhase("setup");
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const macro = await macrosApi.create({
        name: name.trim(),
        platform: "android",
        runner: "pc",
        targetUrl: `android-app://${pkg}`,
        steps,
        variables,
      });
      await agent.clearRecording().catch(() => {});
      setSavedId(macro.id);
      setPhase("saved");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function restart() {
    await agent.clearRecording().catch(() => {});
    setSteps([]);
    setVariables([]);
    setCaptured([]);
    setPhase("setup");
  }

  return (
    <div>
      <Stepper current={stageOf(shownPhase)} done={shownPhase === "saved"} />
      {error && <p className="mt-6 rounded-xl bg-danger-soft p-3.5 text-sm text-danger">{error}</p>}

      {shownPhase === "checking" && (
        <p className="mt-16 flex items-center justify-center gap-2 text-sm text-muted">
          <span className="size-2 animate-rec rounded-full bg-accent" />
          휴대폰 도우미를 확인하는 중…
        </p>
      )}

      {shownPhase === "install" && (
        <section className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">PC에서 휴대폰 도우미를 켜 주세요</h1>
          <p className="mt-1.5 text-sm text-muted">
            안드로이드 휴대폰을 PC에 연결하면, 도우미가 휴대폰 화면 조작을 기록하고 대신 눌러 줘요. 처음 한 번만 준비하면 돼요.
          </p>
          <AgentSetup />
        </section>
      )}

      {shownPhase === "setup" && (
        <section className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">어떤 앱을 녹화할까요?</h1>
          <p className="mt-1.5 text-sm text-muted">
            앱을 고르고 녹화를 시작하면 휴대폰에서 앱이 열려요. 평소처럼 로그인하고 예약하면 돼요.
          </p>
          {online.length === 0 ? (
            <DeviceHelp ag={ag} />
          ) : (
            <Card className="mt-6 space-y-5 p-6">
              {online.length > 1 && (
                <Field label="휴대폰" htmlFor="serial">
                  <select
                    id="serial"
                    value={serial}
                    onChange={(e) => setSerial(e.target.value)}
                    className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
                  >
                    <option value="">{online[0].model} (처음 연결된 휴대폰)</option>
                    {online.map((d) => (
                      <option key={d.serial} value={d.serial}>
                        {d.model} · {d.serial}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <PackagePicker serial={serial || online[0].serial} value={pkg} onChange={setPkg} />
              <Field label="매크로 이름" htmlFor="app-name" hint="나중에 바꿀 수 있어요">
                <Input id="app-name" placeholder="예: 화요일 아침 PT 예약" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
                <p className="text-xs text-muted">
                  <IconPhone size={13} className="mr-1 inline" />
                  {online.find((d) => d.serial === serial)?.model ?? online[0].model} 에서 녹화해요
                </p>
                <Button variant="record" size="lg" disabled={busy} onClick={begin}>
                  <IconRecord size={12} />
                  {busy ? "앱 여는 중…" : "녹화 시작"}
                </Button>
              </div>
            </Card>
          )}
          <Tips />
        </section>
      )}

      {shownPhase === "recording" && (
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="size-2.5 animate-rec rounded-full bg-danger" />
                <h1 className="text-2xl font-bold tracking-tight">녹화 중</h1>
              </div>
              <p className="mt-1.5 text-sm text-muted">
                휴대폰의 <b className="text-fg">{pkg}</b> 앱에서 평소처럼 예약해 주세요. 끝나면 녹화를 멈추세요.
              </p>
            </div>
            <Button variant="record" size="lg" onClick={finish} disabled={busy}>
              <IconStop size={14} />
              {busy ? "마무리하는 중…" : "녹화 끝내기"}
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
                다음 동작을 기다리는 중… 화면을 읽는 데 1~2초 걸려서, 천천히 눌러 주면 더 정확해요.
              </li>
            </ol>
          </Card>
          <p className="mt-4 text-center text-xs text-muted">
            <button type="button" onClick={cancel} className="underline">
              녹화 취소
            </button>
          </p>
        </section>
      )}

      {shownPhase === "review" && (
        <section className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">녹화된 단계를 확인하세요</h1>
          <p className="mt-1.5 text-sm text-muted">
            필요 없는 단계는 지우고, 날짜나 강사처럼 매번 바뀌는 입력은 변수로 지정하세요. &lsquo;위치로 누르기&rsquo; 단계는
            글자가 없는 버튼이라 화면 위치를 기억해 둔 거예요.
          </p>
          <Card className="mt-6 p-6">
            <Field label="매크로 이름" htmlFor="app-name2">
              <Input id="app-name2" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </Card>
          <StepEditor steps={steps} onChange={setSteps} variables={variables} onVariablesChange={setVariables} />
          <div className="sticky bottom-0 mt-6 flex items-center justify-between gap-3 border-t border-border bg-bg/90 py-4 backdrop-blur">
            <Button variant="ghost" onClick={restart}>
              다시 녹화
            </Button>
            <Button size="lg" disabled={steps.length < 2 || !name.trim() || busy} onClick={save}>
              <IconCheck size={16} />
              {busy ? "저장 중…" : "매크로 저장"}
            </Button>
          </div>
        </section>
      )}

      {shownPhase === "saved" && (
        <section className="mt-16 flex flex-col items-center text-center">
          <span className="grid size-16 place-items-center rounded-full bg-success-soft text-success">
            <IconCheck size={28} />
          </span>
          <h1 className="mt-6 text-2xl font-bold tracking-tight">앱 매크로를 만들었어요</h1>
          <p className="mt-2 text-sm text-muted">
            <b className="text-fg">{name}</b> · {steps.length}단계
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

function PackagePicker({ serial, value, onChange }: { serial: string; value: string; onChange: (v: string) => void }) {
  const [list, setList] = useState<string[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    let alive = true;
    agent.packages(serial).then(
      (r) => alive && setList(r.packages),
      (e) => alive && setErr((e as Error).message),
    );
    return () => {
      alive = false;
    };
  }, [serial]);
  const shown = useMemo(() => (list ?? []).filter((p) => p.toLowerCase().includes(q.toLowerCase())).slice(0, 60), [list, q]);

  return (
    <Field label="녹화할 앱" htmlFor="pkg-q" hint="앱 이름 대신 패키지 이름으로 보여요. 예약 앱 회사 이름(영문)으로 찾아보세요.">
      <div className="space-y-2">
        <Input id="pkg-q" placeholder="찾기 (예: gym, pilates, naver)" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="max-h-56 overflow-y-auto rounded-xl border border-border">
          <label className="flex cursor-pointer items-center gap-3 border-b border-border px-3.5 py-2.5 text-sm hover:bg-surface-2">
            <input type="radio" name="pkg" checked={value === ""} onChange={() => onChange("")} />
            <span>
              지금 휴대폰에 열려 있는 앱
              <span className="block text-xs text-muted">앱을 먼저 열어 두고 녹화를 시작하세요</span>
            </span>
          </label>
          {err && <p className="px-3.5 py-2.5 text-sm text-danger">{err}</p>}
          {!list && !err && <p className="px-3.5 py-2.5 text-sm text-muted">앱 목록을 불러오는 중…</p>}
          {shown.map((p) => (
            <label key={p} className="flex cursor-pointer items-center gap-3 px-3.5 py-2 text-sm hover:bg-surface-2">
              <input type="radio" name="pkg" checked={value === p} onChange={() => onChange(p)} />
              <span className="truncate font-mono text-[13px]">{p}</span>
            </label>
          ))}
        </div>
      </div>
    </Field>
  );
}

function DeviceHelp({ ag }: { ag: AgentState }) {
  const unauthorized = ag.state === "ready" && ag.devices.some((d) => d.state === "unauthorized");
  const adbError = ag.state === "ready" && !ag.adb.ok ? ag.adb.error : null;
  return (
    <Card className="mt-6 space-y-3 p-6">
      <p className="flex items-center gap-2 font-medium">
        <span className="size-2 animate-rec rounded-full bg-accent" />
        {adbError ? "adb 를 찾지 못했어요" : unauthorized ? "휴대폰에서 허용을 눌러 주세요" : "휴대폰을 연결해 주세요"}
      </p>
      <p className="text-sm text-muted">
        {adbError
          ? "Android platform-tools 를 설치하고 도우미를 다시 켜 주세요. (아래 준비 방법 2번)"
          : unauthorized
            ? "휴대폰 화면에 뜬 'USB 디버깅을 허용하시겠습니까?'에서 '허용'을 눌러 주세요. '이 컴퓨터에서 항상 허용'도 체크하면 다음부터 안 물어봐요."
            : "도우미는 켜져 있어요. USB 케이블로 휴대폰을 연결하고, 휴대폰의 개발자 옵션에서 USB 디버깅을 켜 주세요."}
      </p>
    </Card>
  );
}

function AgentSetup() {
  const [downloaded, setDownloaded] = useState(false);
  const code = "rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[13px]";
  const steps = [
    {
      title: "휴대폰에서 USB 디버깅 켜기",
      body: (
        <>
          설정 → 휴대전화 정보 → 소프트웨어 정보 → <b>빌드번호</b>를 7번 누르면 개발자 옵션이 생겨요. 설정 → 개발자 옵션 →{" "}
          <b>USB 디버깅</b>을 켜 주세요.
        </>
      ),
    },
    {
      title: "PC에 adb 와 Node.js 설치",
      body: (
        <>
          Windows: <code className={code}>winget install Google.PlatformTools OpenJS.NodeJS.LTS</code>
          <br />
          Mac: <code className={code}>brew install android-platform-tools node</code>
        </>
      ),
    },
    {
      title: "휴대폰 도우미 받아서 켜기",
      body: (
        <>
          압축을 풀고 Windows 는 <b>start-windows.bat</b> 을 더블클릭, Mac 은 터미널에서 그 폴더로 가서{" "}
          <code className={code}>node ddalkak-agent.mjs</code> 를 실행하세요. 창은 켜 둔 채로 두세요.
        </>
      ),
      action: (
        <a
          href="/api/agent"
          download
          onClick={() => setDownloaded(true)}
          className={buttonClass(downloaded ? "secondary" : "primary", "sm", "mt-2.5")}
        >
          <IconDownload size={15} />
          {downloaded ? "다시 받기" : "휴대폰 도우미 받기 (.zip)"}
        </a>
      ),
    },
    {
      title: "USB로 휴대폰 연결",
      body: "휴대폰에 'USB 디버깅을 허용하시겠습니까?'가 뜨면 '허용'을 눌러 주세요.",
    },
  ];
  return (
    <Card className="mt-6 p-6">
      <ol className="space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-semibold">
              {i === 2 && downloaded ? <IconCheck size={14} /> : i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{s.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{s.body}</p>
              {s.action}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-sm text-muted">
        <span className="size-2 animate-rec rounded-full bg-accent" />
        도우미를 기다리는 중이에요. 켜지면 다음 단계로 자동으로 넘어가요.
      </p>
    </Card>
  );
}

function Tips() {
  const tips = [
    "안드로이드 휴대폰만 돼요. 아이폰 앱은 아직 자동화할 수 없어요.",
    "화면을 읽는 데 1~2초 걸려요. 한 번 누르고 화면이 바뀌면 다음을 눌러 주세요.",
    "한글을 입력하는 단계가 있으면 휴대폰에 ADBKeyBoard 앱을 설치해 주세요 (영문·숫자는 그냥 돼요).",
    "예약 실행은 그 시각에 PC와 도우미가 켜져 있고 휴대폰이 연결돼 있어야 해요.",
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
            <span className={`whitespace-nowrap ${active ? "font-medium" : "hidden text-muted sm:inline"}`}>{label}</span>
            {i < STAGES.length - 1 && <span className="mx-1 h-px flex-1 bg-border" />}
          </li>
        );
      })}
    </ol>
  );
}
