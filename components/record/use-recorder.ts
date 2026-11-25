"use client";

// 녹화 화면용 확장 프로그램 연동 훅 (lib/extension.ts 위의 얇은 층).
import { useCallback, useEffect, useRef, useState } from "react";
import type { Step } from "@/lib/types";
import { extension, onExtensionEvent, type Recording } from "@/lib/extension";

export function useRecorder() {
  /** null = 확인 중 */
  const [installed, setInstalled] = useState<boolean | null>(null);
  /** 이 화면에서 기다리다가 방금 설치된 경우 */
  const [justInstalled, setJustInstalled] = useState(false);
  const installedRef = useRef<boolean | null>(null);
  useEffect(() => {
    installedRef.current = installed;
  }, [installed]);
  const markInstalled = useCallback(() => {
    if (installedRef.current === false) setJustInstalled(true);
    setInstalled(true);
  }, []);
  const [recordingNow, setRecordingNow] = useState(false);
  const [captured, setCaptured] = useState<Step[]>([]);
  /** 녹화가 끝나 가져올 결과 (overlay 의 '완료'로 끝낸 경우 포함) */
  const [finished, setFinished] = useState<Recording | null>(null);

  const recheck = useCallback(async (tries = 2) => {
    for (let i = 0; i <= tries; i++) {
      try {
        const st = await extension.ping();
        setInstalled(true);
        setRecordingNow(st.recording);
        // 저장하지 않은 녹화가 남아 있으면 이어서 확인합니다.
        if (!st.recording) {
          const pending = await extension.getRecording();
          if (pending && pending.steps.length > 0) setFinished(pending);
        }
        return true;
      } catch {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    setInstalled(false);
    return false;
  }, []);

  useEffect(() => {
    const off = onExtensionEvent((e) => {
      if (e.type === "READY") markInstalled();
      if (e.type === "RECORDING_STARTED") {
        setRecordingNow(true);
        setCaptured(e.steps);
      }
      if (e.type === "RECORDING_STEP") setCaptured(e.steps);
      if (e.type === "RECORDING_FINISHED") {
        setRecordingNow(false);
        setFinished(e.recording);
      }
      if (e.type === "RECORDING_CANCELED") setRecordingNow(false);
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 비동기 확인이라 상태는 응답 뒤에 바뀜
    recheck();
    return off;
  }, [recheck, markInstalled]);

  // 설치를 기다리는 동안 2초마다 확인합니다. 설치되면 새로고침 없이 바로 알아봐요.
  useEffect(() => {
    if (installed !== false) return;
    const t = setInterval(() => {
      extension.ping().then(markInstalled, () => {});
    }, 2000);
    return () => clearInterval(t);
  }, [installed, markInstalled]);

  return {
    installed,
    justInstalled,
    recordingNow,
    captured,
    finished,
    recheck: () => recheck(0),
    startRecording: (url: string) => extension.startRecording(url),
    stopRecording: () => extension.stopRecording(),
    cancelRecording: () => extension.cancelRecording(),
    /** 저장했거나 버린 녹화를 확장에서 지웁니다. */
    clear: () => {
      setFinished(null);
      setCaptured([]);
      return extension.clearRecording().catch(() => {});
    },
  };
}
