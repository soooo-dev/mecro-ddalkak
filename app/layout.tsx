import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "매크로 딸깍",
  description: "웹페이지 조작을 녹화하면 매크로가 됩니다. 체육관·필라테스 예약을 딸깍 한 번에.",
  // 크롬 확장이 이 페이지를 매크로 딸깍 웹앱으로 알아보는 표시
  other: { "ddalkak-app": "1" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
