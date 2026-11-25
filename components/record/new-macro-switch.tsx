"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconGlobe, IconPhone, IconUsb } from "@/components/icons";
import { RecordFlow } from "./record-flow";
import { AppRecordFlow } from "./app-record-flow";
import { PhoneAppSetup } from "./phone-app-setup";

/** 웹사이트 매크로 / 휴대폰 앱 매크로 고르기 (?type=app) */
export function NewMacroSwitch() {
  const params = useSearchParams();
  const app = params.get("type") === "app";
  const pc = params.get("via") === "pc";
  const tab = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      active ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
    }`;
  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-colors ${
      active ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-fg"
    }`;
  return (
    <>
      <nav aria-label="매크로 종류" className="mb-8 flex gap-1 rounded-xl bg-surface-2 p-1">
        <Link href="/macros/new" className={tab(!app)} aria-current={!app ? "page" : undefined}>
          <IconGlobe size={15} />
          웹사이트
        </Link>
        <Link href="/macros/new?type=app" className={tab(app)} aria-current={app ? "page" : undefined}>
          <IconPhone size={15} />
          휴대폰 앱
        </Link>
      </nav>
      {app ? (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">녹화 방법</span>
            <Link href="/macros/new?type=app" className={chip(!pc)} aria-current={!pc ? "page" : undefined}>
              <IconPhone size={14} />
              휴대폰 도우미 앱 <span className="text-xs opacity-70">추천</span>
            </Link>
            <Link href="/macros/new?type=app&via=pc" className={chip(pc)} aria-current={pc ? "page" : undefined}>
              <IconUsb size={14} />
              PC 에 USB 연결
            </Link>
          </div>
          {pc ? <AppRecordFlow /> : <PhoneAppSetup />}
        </>
      ) : (
        <RecordFlow />
      )}
    </>
  );
}
