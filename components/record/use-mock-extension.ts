"use client";

// 확장 프로그램 연동 목업. 엔진의 lib/extension.ts (useExtension, startRecording,
// 녹화 결과 가져오기)가 생기면 이 훅을 그것으로 교체하세요.
// 데모용 URL 파라미터: ?ext=0 → 미설치 화면, ?import=1 → 녹화 결과 확인 화면
import { useCallback, useEffect, useRef, useState } from "react";
import type { Step } from "@/lib/types";
import { mockRecordedSteps } from "@/lib/mock-data";

export function useMockExtension() {
  const [installed, setInstalled] = useState(true);
  const [importRequested, setImportRequested] = useState(false);
  const [captured, setCaptured] = useState<Step[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 시 한 번 URL에서 데모 상태를 읽음
    if (q.get("ext") === "0") setInstalled(false);
    if (q.get("import") === "1") setImportRequested(true);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const startRecording = useCallback((url: string) => {
    const first = { ...mockRecordedSteps[0], value: url };
    setCaptured([first]);
    let i = 1;
    timer.current = setInterval(() => {
      if (i >= mockRecordedSteps.length) {
        if (timer.current) clearInterval(timer.current);
        return;
      }
      const next = mockRecordedSteps[i];
      setCaptured((prev) => [...prev, next]);
      i += 1;
    }, 1100);
  }, []);

  const stopRecording = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  return {
    installed,
    /** 데모: "설치했어요" 버튼에서 호출 */
    recheck: () => setInstalled(true),
    importRequested,
    importedSteps: mockRecordedSteps,
    captured,
    startRecording,
    stopRecording,
  };
}
