import { recordRun } from "@/lib/macro/store";
import { errorResponse, json, options } from "@/lib/macro/http";

// 확장 프로그램이 실행 시작/결과를 보고하는 곳
export async function POST(request: Request, ctx: RouteContext<"/api/macros/[id]/runs">) {
  try {
    const { id } = await ctx.params;
    const macro = await recordRun(id, await request.json());
    if (!macro) return json({ error: "매크로를 찾을 수 없어요." }, { status: 404 });
    return json({ macro });
  } catch (err) {
    return errorResponse(err);
  }
}

export const OPTIONS = options;
