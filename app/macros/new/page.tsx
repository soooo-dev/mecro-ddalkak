"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Step } from "@/lib/types";
import { extension, onExtensionEvent, useExtension, type Recording } from "@/lib/extension";
import { draftFromRecording, macrosApi, type MacroInput } from "@/lib/macro/client";
import { ExtensionNotice } from "../_components/ExtensionNotice";
import { StepList } from "../_components/StepList";
import { Button, Card, Input } from "../_components/ui";

type Phase = "idle" | "recording" | "review";

export default function NewMacroPage() {
  const router = useRouter();
  const ext = useExtension();
  const [url, setUrl] = useState("");
  const [rawPhase, setPhase] = useState<Phase>("idle");
  const [liveCount, setLiveCount] = useState(0);
  const [draft, setDraft] = useState<MacroInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadRecording = (rec: Recording | null) => {
    if (!rec || rec.steps.length === 0) return;
    setDraft(draftFromRecording(rec));
    setPhase("review");
  };

  // 녹화를 마치고 돌아왔거나, 이전에 저장 안 한 녹화가 있으면 불러옵니다.
  useEffect(() => {
    if (ext.state !== "ready" || ext.recording) return;
    extension.getRecording().then(loadRecording).catch(() => {});
  }, [ext.state]); // eslint-disable-line react-hooks/exhaustive-deps

  // 다른 탭에서 이미 녹화 중이면 녹화 화면을 보여 줍니다.
  const phase: Phase = rawPhase === "idle" && ext.state === "ready" && ext.recording ? "recording" : rawPhase;

  useEffect(
    () =>
      onExtensionEvent((e) => {
        if (e.type === "RECORDING_STARTED") {
          setPhase("recording");
          setLiveCount(1);
        }
        if (e.type === "RECORDING_STEP") setLiveCount(e.count);
        if (e.type === "RECORDING_FINISHED") loadRecording(e.recording);
        if (e.type === "RECORDING_CANCELED") setPhase("idle");
      }),
    [],
  );

  const start = async () => {
    setError(null);
    try {
      await extension.startRecording(url.trim());
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    try {
      const macro = await macrosApi.create(draft);
      await extension.clearRecording().catch(() => {});
      router.push(`/macros/${macro.id}`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const discard = async () => {
    await extension.clearRecording().catch(() => {});
    setDraft(null);
    setPhase("idle");
  };

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <h1 className="text-2xl font-bold">새 매크로 녹화</h1>
      <ExtensionNotice ext={ext} />

      {phase === "idle" && (
        <Card className="space-y-4">
          <div>
            <p className="font-semibold">어느 사이트에서 시작할까요?</p>
            <p className="text-sm text-neutral-500">새 탭이 열리면 평소처럼 예약해 보세요. 클릭과 입력이 단계로 기록돼요. 다 끝나면 화면 오른쪽 아래 &lsquo;완료&rsquo;를 누르세요.</p>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              start();
            }}
          >
            <Input name="url" placeholder="예: https://mygym.co.kr/reserve" value={url} onChange={(e) => setUrl(e.target.value)} />
            <Button type="submit" disabled={!url.trim() || ext.state !== "ready"}>
              녹화 시작
            </Button>
          </form>
        </Card>
      )}

      {phase === "recording" && (
        <Card className="space-y-3">
          <p className="flex items-center gap-2 font-semibold">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> 녹화 중 · {liveCount}단계
          </p>
          <p className="text-sm text-neutral-500">열린 탭에서 예약을 진행하세요. 끝나면 그 탭의 &lsquo;완료&rsquo; 버튼이나 아래 버튼을 누르세요.</p>
          <div className="flex gap-2">
            <Button onClick={() => extension.stopRecording().then(loadRecording)}>녹화 완료</Button>
            <Button variant="ghost" onClick={() => extension.cancelRecording().then(() => setPhase("idle"))}>
              취소
            </Button>
          </div>
        </Card>
      )}

      {phase === "review" && draft && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <label className="block space-y-1">
              <span className="text-sm font-medium">매크로 이름</span>
              <Input name="name" value={draft.name ?? ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <p className="text-sm text-neutral-500">
              필요 없는 단계는 지우고, 매번 바뀌는 값(날짜, 시간, 강좌명)은 &lsquo;변수로 지정&rsquo;하세요. 비밀번호는 저장되지 않아요.
            </p>
          </Card>
          <StepList steps={draft.steps ?? []} onChange={(steps: Step[]) => setDraft({ ...draft, steps })} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={discard}>
              다시 녹화
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? "저장 중…" : "매크로 저장"}
            </Button>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </main>
  );
}
