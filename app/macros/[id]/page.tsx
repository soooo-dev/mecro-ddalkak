import Link from "next/link";
import { notFound } from "next/navigation";
import { getMacro, mockMacros } from "@/lib/mock-data";
import { MacroDetail } from "@/components/macro/macro-detail";
import { IconArrowLeft } from "@/components/icons";

export function generateStaticParams() {
  return mockMacros.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: PageProps<"/macros/[id]">) {
  const { id } = await params;
  const macro = await getMacro(id);
  return { title: macro ? `${macro.name} · 매크로 딸깍` : "매크로 딸깍" };
}

export default async function MacroPage({ params }: PageProps<"/macros/[id]">) {
  const { id } = await params;
  const macro = await getMacro(id);
  if (!macro) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/macros" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <IconArrowLeft size={15} />내 매크로
      </Link>
      <div className="mt-5">
        <MacroDetail macro={macro} />
      </div>
    </div>
  );
}
