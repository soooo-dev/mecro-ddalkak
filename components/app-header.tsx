import Link from "next/link";
import { Logo } from "./logo";
import { LinkButton } from "./ui/button";
import { IconPlus } from "./icons";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="매크로 딸깍 홈">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1">
          <Link
            href="/macros"
            className="rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            내 매크로
          </Link>
          <LinkButton href="/macros/new" size="sm" className="ml-1">
            <IconPlus size={16} />
            <span className="hidden sm:inline">새 매크로</span>
          </LinkButton>
        </nav>
      </div>
    </header>
  );
}
