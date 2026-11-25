import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getMacro } from "@/lib/macro/store";
import { MacroDetail } from "@/components/macro/macro-detail";
import { IconArrowLeft } from "@/components/icons";

export async function generateMetadata({ params }: PageProps<"/macros/[id]">) {
  const { id } = await params;
  const macro = await getMacro(id);
  return { title: macro ? `${macro.name} · 매크로 딸깍` : "매크로 딸깍" };
}

export default function MacroPage({ params }: PageProps<"/macros/[id]">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/macros" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <IconArrowLeft size={15} />내 매크로
      </Link>
      <div className="mt-5">
        <Suspense fallback={<p className="text-sm text-muted">불러오는 중…</p>}>
          <Detail params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function Detail({ params }: { params: PageProps<"/macros/[id]">["params"] }) {
  const { id } = await params;
  const macro = await getMacro(id);
  if (!macro) notFound();
  return <MacroDetail macro={macro} />;
}
