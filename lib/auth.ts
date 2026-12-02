import { createHash, timingSafeEqual } from "node:crypto";

// 접근 비밀번호. DDALKAK_PASSWORD 가 있으면 웹앱과 API 를 이 비밀번호로 잠급니다.
// 내 PC(npm run dev)에서는 없어도 되지만, 인터넷에 배포할 때는 꼭 넣어야 해요.
export const AUTH_COOKIE = "ddalkak_session";

export function appPassword(): string | undefined {
  return process.env.DDALKAK_PASSWORD || undefined;
}

/** 비밀번호 없이 인터넷(Vercel)에 올라간 상태. 이때는 모든 매크로가 공개되니 막습니다. */
export function needsPasswordSetup(): boolean {
  return !appPassword() && Boolean(process.env.VERCEL);
}

/** 쿠키에 넣는 값: 비밀번호 자체가 아니라 해시. 비밀번호를 바꾸면 기존 로그인은 풀려요. */
export function sessionToken(password: string): string {
  return createHash("sha256").update(`ddalkak-session:${password}`).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function isValidSession(cookie: string | undefined): boolean {
  const pw = appPassword();
  if (!pw) return true;
  return Boolean(cookie) && safeEqual(cookie!, sessionToken(pw));
}

export function checkPassword(input: unknown): boolean {
  const pw = appPassword();
  return Boolean(pw) && typeof input === "string" && safeEqual(sessionToken(input), sessionToken(pw!));
}
