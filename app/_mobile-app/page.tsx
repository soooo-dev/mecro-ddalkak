import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { IconMonitor, IconPhone } from "@/components/icons";
import { ServerAddress } from "./server-address";

export const metadata: Metadata = { title: "모바일 앱 · 매크로 딸깍" };

const INSTALL = [
  {
    title: "휴대폰에 Expo Go 설치",
    body: (
      <>
        <a className="text-accent hover:underline" href="https://play.google.com/store/apps/details?id=host.exp.exponent">
          Play 스토어
        </a>{" "}
        또는{" "}
        <a className="text-accent hover:underline" href="https://apps.apple.com/app/expo-go/id982107779">
          App Store
        </a>
        에서 무료로 받아요. 스토어 등록 전까지 매크로 딸깍 앱을 여는 데 써요.
      </>
    ),
  },
  {
    title: "PC에서 앱 켜기",
    body: (
      <>
        저장소의 <code className="rounded bg-surface-2 px-1.5 py-0.5 text-[13px]">mobile</code> 폴더에서{" "}
        <code className="rounded bg-surface-2 px-1.5 py-0.5 text-[13px]">npm install</code> 후{" "}
        <code className="rounded bg-surface-2 px-1.5 py-0.5 text-[13px]">npx expo start</code> 를 실행하면 QR 코드가 떠요.
      </>
    ),
  },
  {
    title: "QR 코드 찍기",
    body: "안드로이드는 Expo Go 에서, 아이폰은 기본 카메라로 찍으면 앱이 열려요. 휴대폰과 PC가 같은 와이파이에 있어야 해요.",
  },
  {
    title: "웹앱 주소 연결",
    body: "앱 오른쪽 위 설정에 아래 주소를 넣으면 웹에서 만든 매크로도 앱에 함께 보여요.",
  },
];

const COMPARE = [
  { label: "녹화", web: "PC 크롬 확장", app: "앱 안 브라우저" },
  { label: "바로 실행", web: "됨", app: "됨" },
  { label: "정해진 시각 예약 실행", web: "됨 (크롬이 켜져 있을 때)", app: "아직 (웹에서 예약)" },
  { label: "로그인 유지", web: "내 크롬 그대로", app: "앱 안 브라우저에 저장" },
];

export default function MobileAppPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
        <IconPhone size={24} />
      </span>
      <h1 className="mt-5 text-3xl font-bold tracking-tight">휴대폰에서도 딸깍</h1>
      <p className="mt-3 max-w-xl leading-relaxed text-muted">
        모바일 앱은 예약 사이트를 앱 안 브라우저로 열어서, 평소처럼 누른 동작을 그대로 기록해요. 저장한 매크로는
        웹과 같은 곳에 저장되니 어디서 만들어도 함께 보여요.
      </p>

      <section className="mt-10 rounded-2xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-4 font-semibold">앱 열기</h2>
        <ol className="divide-y divide-border">
          {INSTALL.map((s, i) => (
            <li key={s.title} className="flex gap-4 px-5 py-4">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-medium text-accent-fg">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-medium">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{s.body}</p>
                {i === INSTALL.length - 1 ? (
                  <div className="mt-3">
                    <ServerAddress />
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-4 font-semibold">웹과 앱, 무엇이 다른가요</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr className="border-b border-border">
              <th className="px-5 py-3 font-medium" />
              <th className="px-3 py-3 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <IconMonitor size={14} /> 웹
                </span>
              </th>
              <th className="px-3 py-3 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <IconPhone size={14} /> 앱
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {COMPARE.map((r) => (
              <tr key={r.label}>
                <td className="px-5 py-3 font-medium">{r.label}</td>
                <td className="px-3 py-3 text-muted">{r.web}</td>
                <td className="px-3 py-3 text-muted">{r.app}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <LinkButton href="/macros" variant="secondary">
          내 매크로 보기
        </LinkButton>
        <LinkButton href="/macros/new" variant="ghost">
          PC 크롬으로 녹화하기
        </LinkButton>
      </div>
    </div>
  );
}
