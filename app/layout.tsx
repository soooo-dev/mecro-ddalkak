import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import "./globals.css";

export const metadata: Metadata = {
  title: "매크로 딸깍",
  description: "한 번 해 보이면, 다음부터는 딸깍. 웹페이지 조작을 녹화해 예약 매크로로 만들어요.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AppHeader />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-border py-6 text-center text-xs text-muted">
          매크로 딸깍 · 사이트 이용약관을 지키는 범위에서 사용해 주세요
        </footer>
      </body>
    </html>
  );
}
