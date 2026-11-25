"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Macro } from "@/lib/types";
import { macrosApi } from "@/lib/macro/client";
import { describeSchedule, scheduledItems } from "@/lib/macro/schedule";
import { extension, useExtension } from "@/lib/extension";
import { ExtensionNotice } from "./_components/ExtensionNotice";
import { Badge, Button, Card } from "./_components/ui";

export default function MacrosPage() {
  const ext = useExtension();
  const [macros, setMacros] = useState<Macro[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    macrosApi.list().then(setMacros, (e) => setError(e.message));
  }, []);

  // 예약 목록을 확장과 맞춥니다 (다른 기기/탭에서 바뀐 것 반영).
  useEffect(() => {
    if (ext.state === "ready" && macros) extension.syncSchedules(scheduledItems(macros)).catch(() => {});
  }, [ext.state, macros]);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">내 매크로</h1>
          <p className="text-sm text-neutral-500">한 번 녹화하면 다음부터는 딸깍.</p>
        </div>
        <Link href="/macros/new">
          <Button>+ 새 매크로 녹화</Button>
        </Link>
      </div>

      <ExtensionNotice ext={ext} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {macros && macros.length === 0 && (
        <Card className="text-center text-sm text-neutral-500">아직 매크로가 없어요. 예약하는 과정을 한 번 녹화해 보세요.</Card>
      )}

      <ul className="space-y-3">
        {macros?.map((m) => (
          <li key={m.id}>
            <Link href={`/macros/${m.id}`} className="block">
              <Card className="transition hover:border-neutral-400">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.name}</p>
                    <p className="truncate text-sm text-neutral-500">
                      {m.steps.length}단계 · {describeSchedule(m.schedule)}
                    </p>
                  </div>
                  {m.lastRun?.status === "success" && <Badge tone="green">최근 성공</Badge>}
                  {m.lastRun?.status === "failed" && <Badge tone="red">최근 실패</Badge>}
                  {m.lastRun?.status === "running" && <Badge tone="blue">실행 중</Badge>}
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
