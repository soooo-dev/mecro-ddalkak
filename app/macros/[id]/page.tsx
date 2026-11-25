import { Suspense } from "react";
import { MacroDetail } from "./MacroDetail";

export default function MacroDetailPage({ params }: PageProps<"/macros/[id]">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-4 py-10 text-sm text-neutral-500">불러오는 중…</main>}>
      <MacroDetail params={params} />
    </Suspense>
  );
}
