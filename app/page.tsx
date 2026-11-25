import { LinkButton } from "@/components/ui/button";
import { IconArrowRight, IconClock, IconEdit, IconRecord } from "@/components/icons";

const STEPS = [
  {
    icon: IconRecord,
    title: "한 번 해 보이기",
    body: "예약 사이트를 열고 평소처럼 로그인하고 클릭하세요. 딸깍이 모든 동작을 단계로 기록해요.",
  },
  {
    icon: IconEdit,
    title: "단계 다듬기",
    body: "필요 없는 단계는 지우고, 날짜나 강사처럼 바뀌는 값은 변수로 지정해요.",
  },
  {
    icon: IconClock,
    title: "정해진 시간에 딸깍",
    body: "예약이 열리는 시각을 정해 두면 그때 자동으로 실행하고 결과를 알려 줘요.",
  },
];

const USE_CASES = [
  { emoji: "🧘", title: "필라테스 수업 예약", body: "월요일 9시 오픈 즉시 목요일 저녁 수업" },
  { emoji: "🏋️", title: "헬스장 PT 예약", body: "인기 있는 아침 7시 타임 먼저 잡기" },
  { emoji: "🏊", title: "문화센터 수강신청", body: "신청 시작 1초 만에 수영 초급반" },
  { emoji: "🎾", title: "테니스장 코트 예약", body: "매주 토요일 오전 코트 자동 예약" },
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-4 pt-16 pb-20 sm:px-6 sm:pt-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-danger" />
            녹화만 하면 매크로 완성
          </span>
          <h1 className="mt-6 text-4xl leading-tight font-bold tracking-tight sm:text-5xl sm:leading-tight">
            한 번 해 보이면,
            <br />
            다음부터는 <span className="text-accent">딸깍</span>.
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            운동 수업 예약처럼 매번 반복하는 웹사이트 작업을 녹화해 두세요. 코딩 없이 매크로가 되고, 원하는
            시간에 대신 실행해 드려요.
          </p>
          {/* 모바일 앱(매크로 딸깍 앱) 버전은 보류: 웹/앱 선택 대신 원래 버튼을 씁니다.
          <PlatformChoice />
          */}
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <LinkButton href="/macros/new" size="lg">
              <IconRecord size={14} className="text-danger-soft" />
              녹화로 매크로 만들기
            </LinkButton>
            <LinkButton href="/macros" size="lg" variant="secondary">
              내 매크로 보기
            </LinkButton>
          </div>
        </div>

        {/* 미리보기 */}
        <HeroPreview />
      </section>

      {/* How it works */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto max-w-5xl px-4 py-20 sm:px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight">세 단계면 충분해요</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="rounded-2xl border border-border bg-bg p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
                    <s.icon size={18} />
                  </span>
                  <span className="text-sm font-medium text-muted">STEP {i + 1}</span>
                </div>
                <h3 className="mt-5 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="mx-auto max-w-5xl px-4 py-20 sm:px-6">
        <h2 className="text-center text-2xl font-bold tracking-tight">이런 예약, 이제 맡겨 두세요</h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((u) => (
            <div key={u.title} className="rounded-2xl border border-border bg-surface p-5">
              <span className="text-2xl" aria-hidden="true">
                {u.emoji}
              </span>
              <h3 className="mt-3 font-semibold">{u.title}</h3>
              <p className="mt-1 text-sm text-muted">{u.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-14 text-center">
          <LinkButton href="/macros/new" size="lg">
            첫 매크로 만들기
            <IconArrowRight size={16} />
          </LinkButton>
        </div>
      </section>
    </div>
  );
}

/* 모바일 앱 버전 보류 중 (mobile/, app/_mobile-app). 다시 켤 때 주석을 풀어 주세요.
// 처음 화면에서 웹(PC 크롬)과 모바일 앱 중 고르기
function PlatformChoice() {
  const options = [
    {
      href: "/macros/new",
      icon: IconMonitor,
      title: "웹으로 쓰기",
      body: "PC 크롬에서 녹화하고, 정해진 시각에 예약 실행까지",
      cta: "녹화로 매크로 만들기",
    },
    {
      href: "/app",
      icon: IconPhone,
      title: "앱으로 쓰기",
      body: "휴대폰에서 바로 녹화하고, 누르면 바로 실행",
      cta: "모바일 앱 받기",
    },
  ];
  return (
    <div className="mx-auto mt-8 grid max-w-xl gap-3 text-left sm:grid-cols-2">
      {options.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          className="group rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
            <o.icon size={20} />
          </span>
          <h2 className="mt-4 font-semibold">{o.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{o.body}</p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent">
            {o.cta}
            <IconArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      ))}
    </div>
  );
}
*/

function HeroPreview() {
  const rows = [
    { n: 1, label: "예약 사이트 열기", meta: "studio.example.kr", done: true },
    { n: 2, label: "아이디 · 비밀번호 입력", meta: "입력", done: true },
    { n: 3, label: "토요일 10:00 수업 선택", meta: "클릭", done: true },
    { n: 4, label: "'예약하기' 버튼 클릭", meta: "클릭", done: false },
  ];
  return (
    <div className="mx-auto mt-16 max-w-3xl">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_24px_60px_-30px_rgb(0_0_0/0.25)]">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="ml-3 flex-1 truncate rounded-md bg-surface-2 px-3 py-1 text-xs text-muted">
            studio.example.kr/reserve
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">
            <span className="size-1.5 animate-rec rounded-full bg-danger" />
            녹화 중
          </span>
        </div>
        <ol className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.n} className="flex items-center gap-3 px-5 py-3.5 text-sm">
              <span
                className={`grid size-6 place-items-center rounded-full text-xs font-medium ${
                  r.done ? "bg-accent text-accent-fg" : "border border-dashed border-accent text-accent"
                }`}
              >
                {r.n}
              </span>
              <span className="flex-1 font-medium">{r.label}</span>
              <span className="text-xs text-muted">{r.meta}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
