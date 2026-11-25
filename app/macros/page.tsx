import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { listMacros } from "@/lib/macro/store";
import { ScheduleSync } from "@/components/macro/schedule-sync";
import { MacroCard } from "@/components/macro/macro-card";
import { LinkButton } from "@/components/ui/button";
import { IconPlus, IconRecord } from "@/components/icons";

export const metadata = { title: "내 매크로 · 매크로 딸깍" };

export default function MacrosPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted sm:px-6">불러오는 중…</div>}>
      <MacroList />
    </Suspense>
  );
}

async function MacroList() {
  await connection();
  const macros = await listMacros();
  const scheduled = macros.filter((m) => m.schedule?.enabled).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <ScheduleSync macros={macros} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">내 매크로</h1>
          <p className="mt-1 text-sm text-muted">
            {macros.length}개 · 예약 실행 {scheduled}개
          </p>
        </div>
        <LinkButton href="/macros/new">
          <IconPlus size={16} />새 매크로
        </LinkButton>
      </div>

      {macros.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {macros.map((m) => (
            <MacroCard key={m.id} macro={m} />
          ))}
          <NewMacroTile />
        </div>
      )}
    </div>
  );
}

function NewMacroTile() {
  return (
    <Link
      href="/macros/new"
      className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm text-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
    >
      <IconPlus size={20} />
      녹화해서 새 매크로 만들기
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-border bg-surface px-6 py-20 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-danger-soft text-danger">
        <IconRecord size={20} />
      </span>
      <h2 className="mt-5 text-lg font-semibold">아직 매크로가 없어요</h2>
      <p className="mt-1.5 max-w-sm text-sm text-muted">
        예약 사이트에서 평소처럼 한 번만 해 보세요. 그 과정을 녹화해 매크로로 만들어 드려요.
      </p>
      <LinkButton href="/macros/new" className="mt-6">
        첫 매크로 녹화하기
      </LinkButton>
    </div>
  );
}
