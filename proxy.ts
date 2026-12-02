import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, appPassword, isValidSession, needsPasswordSetup } from "@/lib/auth";

// 1) 다른 사이트가 API 로 매크로를 바꾸지 못하게 막고 (Origin 검사)
// 2) DDALKAK_PASSWORD 가 있으면 로그인한 사람만 매크로 화면과 API 를 쓰게 합니다.

const PUBLIC_PATHS = new Set(["/", "/login", "/api/login"]);

function selfOrigin(req: NextRequest): string {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}

function deny(req: NextRequest, status: number, error: string) {
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error }, { status });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  if (status === 401) url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const method = req.method.toUpperCase();

  // 쓰기 요청은 이 웹앱 화면이나 확장 프로그램에서 온 것만 받습니다.
  if (path.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    const origin = req.headers.get("origin");
    if (origin && origin !== selfOrigin(req) && !origin.startsWith("chrome-extension://")) {
      return NextResponse.json({ error: "다른 사이트에서 온 요청은 받지 않아요." }, { status: 403 });
    }
  }

  if (PUBLIC_PATHS.has(path)) return NextResponse.next();
  if (needsPasswordSetup()) return deny(req, 503, "DDALKAK_PASSWORD 환경 변수를 먼저 설정해 주세요.");
  if (appPassword() && !isValidSession(req.cookies.get(AUTH_COOKIE)?.value)) {
    return deny(req, 401, "로그인이 필요해요.");
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
