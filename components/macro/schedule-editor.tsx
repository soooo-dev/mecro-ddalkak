"use client";

import { useState } from "react";
import type { MacroSchedule } from "@/lib/types";
import { DAY_NAMES, formatSchedule } from "@/lib/format";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const KINDS: { value: MacroSchedule["kind"]; label: string }[] = [
  { value: "weekly", label: "매주" },
  { value: "daily", label: "매일" },
  { value: "once", label: "한 번" },
];

const DEFAULT: MacroSchedule = { enabled: false, kind: "weekly", time: "09:00", weekdays: [1] };

export function ScheduleEditor({
  initial,
  onSave,
}: {
  initial?: MacroSchedule;
  /** 저장 콜백. 성공하면 true 를 돌려주세요. 실패하면 편집 중인 값과 저장 버튼이 그대로 남아요. */
  onSave: (s: MacroSchedule) => Promise<boolean>;
}) {
  const [s, setS] = useState<MacroSchedule>(initial ?? DEFAULT);
  const [saved, setSaved] = useState<MacroSchedule>(initial ?? DEFAULT);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);

  const update = (patch: Partial<MacroSchedule>) => setS((prev) => ({ ...prev, ...patch }));
  const toggleDay = (d: number) => {
    const set = new Set(s.weekdays ?? []);
    if (set.has(d)) set.delete(d);
    else set.add(d);
    update({ weekdays: [...set].sort((a, b) => a - b) });
  };

  return (
    <div className="space-y-5 p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">{s.enabled ? formatSchedule(s) : "예약 실행 꺼짐"}</p>
          <p className="mt-0.5 text-xs text-muted">예약 오픈 시각에 맞춰 자동으로 실행해요</p>
        </div>
        <Switch label="예약 실행" checked={s.enabled} onChange={(enabled) => update({ enabled })} />
      </div>

      <fieldset disabled={!s.enabled} className="space-y-4 transition-opacity disabled:opacity-40">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              onClick={() => update({ kind: k.value })}
              className={`rounded-lg py-1.5 text-sm font-medium transition-colors ${
                s.kind === k.value ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        {s.kind === "weekly" && (
          <div className="flex justify-between gap-1">
            {DAY_NAMES.map((name, d) => {
              const on = s.weekdays?.includes(d);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleDay(d)}
                  className={`grid size-9 place-items-center rounded-full text-sm font-medium transition-colors ${
                    on ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted hover:text-fg"
                  } ${d === 0 && !on ? "text-danger/70" : ""}`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-2">
          {s.kind === "once" && (
            <Input
              type="date"
              aria-label="날짜"
              value={s.date ?? ""}
              onChange={(e) => update({ date: e.target.value })}
            />
          )}
          <Input type="time" aria-label="시간" value={s.time} onChange={(e) => update({ time: e.target.value })} />
        </div>
      </fieldset>

      {dirty && (
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setS(saved)}>
            취소
          </Button>
          <Button
            size="sm"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              if (await onSave(s)) setSaved(s);
              setSaving(false);
            }}
          >
            {saving ? "저장 중…" : "저장"}
          </Button>
        </div>
      )}
    </div>
  );
}
