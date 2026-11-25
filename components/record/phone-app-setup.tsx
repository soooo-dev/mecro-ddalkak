"use client";

// 휴대폰 앱 매크로를 휴대폰만으로: 딸깍 도우미 앱(안드로이드 접근성 서비스)을 설치하고 거기서 녹화해요.
import { useState, useSyncExternalStore } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconCheck, IconDownload, IconPhone } from "@/components/icons";

export const APK_URL = "https://github.com/soooo-dev/mecro-ddalkak/releases/tag/android-latest";

const STEPS: { title: string; body: string }[] = [
  {
    title: "휴대폰에서 도우미 앱 내려받기",
    body: "휴대폰 브라우저로 아래 내려받기 링크를 열고 ddalkak-helper.apk 를 받아 설치해요. '출처를 알 수 없는 앱' 설치를 허용해 달라고 하면 허용해 주세요.",
  },
  {
    title: "접근성 권한 켜기",
    body: "도우미 앱을 열고 '접근성 켜기'를 눌러 '딸깍 도우미'를 켜 주세요. 안드로이드 13 이상에서 '제한된 설정'이라고 막히면, 설정 > 애플리케이션 > 딸깍 도우미 > 오른쪽 위 ⋮ > '제한된 설정 허용' 후 다시 켜면 돼요.",
  },
  {
    title: "서버 주소 확인",
    body: "도우미 앱 아래쪽 '서버 주소'가 지금 보고 있는 이 사이트 주소와 같은지 확인해 주세요. 다르면 아래 주소를 복사해 넣어요.",
  },
  {
    title: "휴대폰에서 녹화",
    body: "도우미 앱에서 '녹화로 새 매크로 만들기' → 예약 앱 고르기 → 평소처럼 예약하고 화면 위 '완료'를 누르면 저장돼요. 저장한 매크로는 여기 내 매크로 목록에도 바로 나타나요.",
  },
];

export function PhoneAppSetup() {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">휴대폰에 도우미 앱을 깔아 주세요</h1>
        <p className="text-muted">
          딸깍 도우미 앱이 휴대폰 안에서 예약 앱 조작을 기록하고, 정해 둔 시간에 대신 눌러 줘요. PC 는 필요 없어요.
        </p>
      </div>

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <IconPhone size={22} />
        </div>
        <div className="flex-1">
          <p className="font-semibold">딸깍 도우미 (안드로이드)</p>
          <p className="text-sm text-muted">안드로이드 8 이상. 아이폰은 아직 지원하지 않아요.</p>
        </div>
        <LinkButton href={APK_URL} target="_blank" rel="noreferrer" size="lg">
          <IconDownload size={18} />
          내려받기
        </LinkButton>
      </Card>

      <ol className="space-y-3">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Card className="flex gap-4 p-5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-fg">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm leading-relaxed text-muted">{s.body}</p>
                {i === 2 && origin ? (
                  <div className="flex items-center gap-2 pt-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-2 px-3 py-2 text-sm">{origin}</code>
                    <Button variant="secondary" size="sm" onClick={copy}>
                      {copied ? <IconCheck size={14} /> : null}
                      {copied ? "복사됨" : "복사"}
                    </Button>
                  </div>
                ) : null}
              </div>
            </Card>
          </li>
        ))}
      </ol>

      <Card className="space-y-1 bg-surface-2 p-5">
        <p className="font-semibold">알아 두면 좋아요</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li>예약 시간에 휴대폰이 켜져 있어야 해요. 잠금 화면(비밀번호·지문)은 풀 수 없으니 예약 시간에는 잠금을 풀어 두거나 화면 꺼짐만 쓰세요.</li>
          <li>예약 실행을 쓰려면 도우미 앱에서 &lsquo;알람 및 리마인더&rsquo; 권한도 켜 주세요. 예약을 바꾸면 앱을 열 때나 30분 안에 휴대폰에 반영돼요.</li>
          <li>비밀번호는 서버에 저장하지 않아요. 실행할 때 휴대폰에서 입력하고, 원하면 그 휴대폰에만 저장해요.</li>
          <li>버튼 정보를 숨기는 일부 앱(게임, 그림으로만 된 화면)은 위치로 누르기로 기록돼요.</li>
        </ul>
      </Card>
    </div>
  );
}
