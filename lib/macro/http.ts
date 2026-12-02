import { ValidationError } from "./validate";

// CORS 헤더는 일부러 붙이지 않아요. 다른 사이트의 스크립트가 매크로를 읽지 못하게 하려는 것이고,
// 크롬 확장은 host_permissions 덕분에 CORS 없이도 API 를 부를 수 있어요. (쓰기 요청의 출처 검사는 proxy.ts)
export function json(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, init);
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ValidationError) return json({ error: err.message }, { status: 400 });
  if (err instanceof SyntaxError) return json({ error: "JSON 형식이 올바르지 않아요." }, { status: 400 });
  console.error(err);
  return json({ error: "서버 오류가 발생했어요." }, { status: 500 });
}
