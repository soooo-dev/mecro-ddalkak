import { Suspense } from "react";
import { NewMacroSwitch } from "@/components/record/new-macro-switch";

export const metadata = { title: "새 매크로 · 매크로 딸깍" };

export default function NewMacroPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Suspense>
        <NewMacroSwitch />
      </Suspense>
    </div>
  );
}
