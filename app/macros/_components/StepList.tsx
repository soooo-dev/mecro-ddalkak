"use client";
import type { Step, StepType } from "@/lib/types";
import { Badge, Input } from "./ui";

const TYPE_NAME: Record<StepType, string> = {
  navigate: "이동",
  click: "클릭",
  type: "입력",
  select: "선택",
  press: "키",
  wait: "대기",
};

interface Props {
  steps: Step[];
  /** 편집 가능 여부. 없으면 읽기 전용 */
  onChange?: (steps: Step[]) => void;
  /** 실행 중 강조할 단계 */
  activeIndex?: number;
  failedIndex?: number;
}

/** 녹화된 단계 목록. 이름/값 수정, 삭제, 순서 변경, 변수 지정, 대기 추가를 할 수 있어요. */
export function StepList({ steps, onChange, activeIndex, failedIndex }: Props) {
  const edit = (i: number, patch: Partial<Step>) => onChange?.(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const remove = (i: number) => onChange?.(steps.filter((_, j) => j !== i));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    onChange?.(next);
  };
  const addWait = (i: number) => {
    const next = [...steps];
    next.splice(i + 1, 0, { id: `st_${Math.random().toString(36).slice(2, 12)}`, type: "wait", label: "1초 대기", waitMs: 1000 });
    onChange?.(next);
  };

  return (
    <ol className="space-y-2">
      {steps.map((s, i) => {
        const hasValue = s.type === "type" || s.type === "select";
        const state = i === failedIndex ? "ring-2 ring-red-300" : i === activeIndex ? "ring-2 ring-blue-300" : "";
        return (
          <li key={s.id} className={`rounded-xl border border-neutral-200 bg-white p-3 ${state}`}>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 w-6 shrink-0 text-right text-xs tabular-nums text-neutral-400">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Badge>{TYPE_NAME[s.type]}</Badge>
                  {onChange ? (
                    <input
                      className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none"
                      value={s.label}
                      onChange={(e) => edit(i, { label: e.target.value })}
                      aria-label="단계 이름"
                    />
                  ) : (
                    <span className="truncate text-sm font-medium">{s.label}</span>
                  )}
                  {s.variable && <Badge tone="blue">변수: {s.variable}</Badge>}
                </div>
                {onChange && hasValue && (
                  <div className="flex items-center gap-2">
                    <Input
                      value={s.value ?? ""}
                      placeholder={s.variable ? "실행할 때 입력" : "값"}
                      onChange={(e) => edit(i, { value: e.target.value })}
                      aria-label="입력값"
                    />
                    <button
                      type="button"
                      className="shrink-0 text-xs text-neutral-500 hover:text-neutral-900"
                      onClick={() => {
                        if (s.variable) return edit(i, { variable: undefined });
                        const name = window.prompt("변수 이름 (예: 날짜, 시간, 강좌)", "");
                        if (name?.trim()) edit(i, { variable: name.trim() });
                      }}
                    >
                      {s.variable ? "변수 해제" : "변수로 지정"}
                    </button>
                  </div>
                )}
                {onChange && s.type === "wait" && (
                  <div className="flex items-center gap-2 text-sm">
                    <Input
                      type="number"
                      min={0}
                      step={0.5}
                      className="w-24"
                      value={(s.waitMs ?? 1000) / 1000}
                      onChange={(e) => {
                        const sec = Math.max(0, Number(e.target.value) || 0);
                        edit(i, { waitMs: Math.round(sec * 1000), label: `${sec}초 대기` });
                      }}
                    />
                    초
                  </div>
                )}
                {s.type === "navigate" && <p className="truncate text-xs text-neutral-500">{s.value}</p>}
              </div>
              {onChange && (
                <div className="flex shrink-0 items-center gap-1 text-neutral-400">
                  <button type="button" className="px-1 hover:text-neutral-900" onClick={() => move(i, -1)} aria-label="위로">↑</button>
                  <button type="button" className="px-1 hover:text-neutral-900" onClick={() => move(i, 1)} aria-label="아래로">↓</button>
                  <button type="button" className="px-1 hover:text-neutral-900" onClick={() => addWait(i)} aria-label="아래에 대기 추가" title="아래에 대기 추가">⏱</button>
                  <button type="button" className="px-1 hover:text-red-600" onClick={() => remove(i)} aria-label="삭제">✕</button>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
