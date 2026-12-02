import { AUTH_COOKIE, appPassword, checkPassword, sessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { password?: unknown };
  if (!appPassword()) return Response.json({ error: "DDALKAK_PASSWORD 환경 변수가 설정되지 않았어요." }, { status: 503 });
  if (!checkPassword(body.password)) {
    // 마구 넣어 보는 시도를 느리게 합니다.
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ error: "비밀번호가 맞지 않아요." }, { status: 401 });
  }
  const secure = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const cookie = [
    `${AUTH_COOKIE}=${sessionToken(appPassword()!)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 365}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
  return Response.json({ ok: true }, { headers: { "Set-Cookie": cookie } });
}
