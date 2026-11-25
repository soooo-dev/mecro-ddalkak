"use client";

import type { MacroVariable, Step } from "@/lib/types";
import { STEP_TYPE_LABEL } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { StepIcon } from "@/components/macro/step-icon";
import { stepValue } from "@/components/macro/step-list";
import { IconTrash, IconVariable } from "@/components/icons";

const VALUE_TYPES = new Set<Step["type"]>(["type", "select", "navigate"]);

export function StepEditor({
  steps,
  onChange,
  variables,
  onVariablesChange,
}: {
  steps: Step[];
  onChange: (steps: Step[]) => void;
  variables: MacroVariable[];
  onVariablesChange: (v: MacroVariable[]) => void;
}) {
  const patch = (id: string, p: Partial<Step>) => onChange(steps.map((s) => (s.id === id ? { ...s, ...p } : s)));

  const remove = (step: Step) => {
    onChange(steps.filter((s) => s.id !== step.id));
    if (step.variable) onVariablesChange(variables.filter((v) => v.name !== step.variable));
  };

  const toggleVariable = (step: Step) => {
    if (step.variable) {
      onVariablesChange(variables.filter((v) => v.name !== step.variable));
      patch(step.id, { variable: undefined });
      return;
    }
    let n = variables.length + 1;
    while (variables.some((v) => v.name === `var${n}`)) n += 1;
    const name = `var${n}`;
    onVariablesChange([...variables, { name, label: step.label, defaultValue: step.value ?? "" }]);
    patch(step.id, { variable: name });
  };

  const renameVariable = (name: string, label: string) =>
    onVariablesChange(variables.map((v) => (v.name === name ? { ...v, label } : v)));

  if (steps.length === 0) {
    return (
      <Card className="mt-4 p-10 text-center text-sm text-muted">
        녹화된 단계가 없어요. 다시 녹화해 주세요.
      </Card>
    );
  }

  return (
    <Card className="mt-4 divide-y divide-border">
      <div className="flex items-center justify-between px-5 py-3 text-sm">
        <span className="font-medium">단계 {steps.length}개</span>
        {variables.length > 0 && <span className="text-accent">변수 {variables.length}개</span>}
      </div>
      {steps.map((step, i) => {
        const variable = variables.find((v) => v.name === step.variable);
        const editableValue = VALUE_TYPES.has(step.type);
        const masked = stepValue(step) === "••••••••";
        return (
          <div key={step.id} className="group flex gap-3 px-4 py-3.5 sm:px-5">
            <div className="flex flex-col items-center gap-1 pt-1">
              <span className="grid size-8 place-items-center rounded-full border border-border text-muted">
                <StepIcon type={step.type} size={15} />
              </span>
              <span className="text-[11px] text-muted tabular-nums">{i + 1}</span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <input
                aria-label={`${i + 1}단계 이름`}
                value={step.label}
                onChange={(e) => patch(step.id, { label: e.target.value })}
                className="-mx-2 w-[calc(100%+1rem)] rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-medium hover:border-border focus:border-accent focus:outline-none focus:ring-4 focus:ring-ring"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">
                  {STEP_TYPE_LABEL[step.type]}
                </span>
                {editableValue && (
                  <input
                    aria-label={`${i + 1}단계 값`}
                    type={masked ? "password" : "text"}
                    value={step.value ?? ""}
                    onChange={(e) => patch(step.id, { value: e.target.value })}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs focus:border-accent focus:outline-none focus:ring-4 focus:ring-ring"
                  />
                )}
                {!editableValue && step.selector && (
                  <code className="truncate font-mono text-[11px] text-muted">{step.selector}</code>
                )}
              </div>
              {variable && (
                <div className="flex items-center gap-2 rounded-lg bg-accent-soft px-2.5 py-1.5">
                  <span className="font-mono text-[11px] text-accent">{`{${variable.name}}`}</span>
                  <input
                    aria-label="변수 이름"
                    value={variable.label}
                    onChange={(e) => renameVariable(variable.name, e.target.value)}
                    placeholder="실행할 때 보일 이름"
                    className="min-w-0 flex-1 bg-transparent text-xs text-accent placeholder:text-accent/60 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-start gap-0.5">
              {editableValue && !masked && (
                <button
                  type="button"
                  onClick={() => toggleVariable(step)}
                  aria-pressed={!!step.variable}
                  title={step.variable ? "변수 해제" : "변수로 지정"}
                  className={`grid size-8 place-items-center rounded-lg transition-colors ${
                    step.variable ? "bg-accent-soft text-accent" : "text-muted hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  <IconVariable size={16} />
                </button>
              )}
              <button
                type="button"
                onClick={() => remove(step)}
                title="단계 삭제"
                aria-label={`${i + 1}단계 삭제`}
                className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <IconTrash size={16} />
              </button>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
