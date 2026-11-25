"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconGlobe, IconPhone } from "@/components/icons";
import { RecordFlow } from "./record-flow";
import { AppRecordFlow } from "./app-record-flow";

/** 웹사이트 매크로 / 휴대폰 앱 매크로 고르기 (?type=app) */
export function NewMacroSwitch() {
  const app = useSearchParams().get("type") === "app";
  const tab = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      active ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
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
      {app ? <AppRecordFlow /> : <RecordFlow />}
    </>
  );
}
