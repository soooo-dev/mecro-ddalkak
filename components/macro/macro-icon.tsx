import { macroIcon } from "@/lib/format";

export function MacroIcon({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-xl bg-surface-2 ${
        size === "lg" ? "size-14 text-2xl" : "size-11 text-xl"
      }`}
      aria-hidden="true"
    >
      {macroIcon({ name })}
    </span>
  );
}
