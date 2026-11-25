import Link from "next/link";
import type { Macro } from "@/lib/types";
import { displayStatus, formatDateTime, formatSchedule, hostOf } from "@/lib/format";
import { StatusBadge } from "./status-badge";
import { MacroIcon } from "./macro-icon";
import { IconAlert, IconCheck, IconClock } from "@/components/icons";

export function MacroCard({ macro }: { macro: Macro }) {
  const run = macro.lastRun;
  return (
    <Link
      href={`/macros/${macro.id}`}
      className="group flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-5 transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_8px_24px_-12px_rgb(0_0_0/0.15)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
    >
      <div className="flex items-start gap-3.5">
        <MacroIcon name={macro.name} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold group-hover:text-accent">{macro.name}</h3>
          <div className="mt-1 flex min-w-0 items-center gap-2">
            <StatusBadge status={displayStatus(macro)} />
            <span className="truncate text-xs text-muted">
              {hostOf(macro.targetUrl)} · {macro.steps.length}단계
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 grid min-w-0 gap-2 border-t border-border pt-4 text-sm">
        <div className="flex min-w-0 items-center gap-2 text-muted">
          <IconClock size={15} className="shrink-0" />
          <span className={macro.schedule?.enabled ? "text-fg" : ""}>
            {macro.schedule?.enabled ? formatSchedule(macro.schedule) : "예약 실행 꺼짐"}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-2 text-muted">
          {run?.status === "failed" ? (
            <IconAlert size={15} className="shrink-0 text-danger" />
          ) : (
            <IconCheck size={15} className={`shrink-0 ${run ? "text-success" : ""}`} />
          )}
          <span className="truncate" title={run ? formatDateTime(run.startedAt) : undefined}>
            {run ? `${formatDateTime(run.startedAt).split(" ")[0]} · ${run.message ?? (run.status === "success" ? "성공" : "실패")}` : "아직 실행 기록 없음"}
          </span>
        </div>
      </div>
    </Link>
  );
}
