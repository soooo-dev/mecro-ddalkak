"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { IconCheck } from "@/components/icons";

/** 지금 보고 있는 웹앱 주소. 앱 설정에 같은 주소를 넣으면 매크로가 함께 보여요. */
export function ServerAddress() {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-bg px-3 py-2">
      <code className="flex-1 truncate text-sm">{origin || "…"}</code>
      <Button
        size="sm"
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard?.writeText(origin).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <IconCheck size={14} /> : null}
        {copied ? "복사됨" : "복사"}
      </Button>
    </div>
  );
}
