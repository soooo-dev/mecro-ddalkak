import { IconDownload } from "@/components/icons";
import { buttonClass } from "@/components/ui/button";

/** 서버가 만든 Playwright 스크립트(.mjs)를 내려받는 버튼 (GET /api/macros/[id]/script) */
export function ExportButton({ href }: { href: string }) {
  return (
    <a href={href} download className={buttonClass("secondary")}>
      <IconDownload size={16} />
      <span className="hidden sm:inline">Playwright 스크립트 내보내기</span>
      <span className="sm:hidden">내보내기</span>
    </a>
  );
}
