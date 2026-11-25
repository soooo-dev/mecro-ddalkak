"use client";
import type { ExtensionState } from "@/lib/extension";
import { Card } from "./ui";

/** 확장 프로그램이 없을 때 설치 방법을 안내합니다. */
export function ExtensionNotice({ ext }: { ext: ExtensionState }) {
  if (ext.state !== "missing") return null;
  return (
    <Card className="border-amber-200 bg-amber-50">
      <p className="font-semibold text-amber-900">크롬 확장 프로그램이 필요해요</p>
      <p className="mt-1 text-sm text-amber-900/80">녹화와 실행은 내 브라우저에서 이루어져요. 그래서 로그인한 상태 그대로 예약할 수 있어요.</p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-amber-900/90">
        <li>크롬 주소창에 <code className="rounded bg-white px-1">chrome://extensions</code> 입력</li>
        <li>오른쪽 위 &lsquo;개발자 모드&rsquo; 켜기</li>
        <li>&lsquo;압축해제된 확장 프로그램 로드&rsquo;로 저장소의 <code className="rounded bg-white px-1">extension</code> 폴더 선택</li>
        <li>이 페이지 새로고침</li>
      </ol>
    </Card>
  );
}
