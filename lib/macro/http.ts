import { ValidationError } from "./validate";

/** 크롬 확장(다른 origin)에서도 API를 부를 수 있게 CORS 헤더를 붙입니다. */
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function json(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, { ...init, headers: { ...CORS_HEADERS, ...(init.headers ?? {}) } });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ValidationError) return json({ error: err.message }, { status: 400 });
  if (err instanceof SyntaxError) return json({ error: "JSON 형식이 올바르지 않아요." }, { status: 400 });
  console.error(err);
  return json({ error: "서버 오류가 발생했어요." }, { status: 500 });
}

export function options(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
