import { connection } from "next/server";
import { getMacro } from "@/lib/macro/store";
import { toPlaywrightScript } from "@/lib/macro/playwright";
import { json } from "@/lib/macro/http";

// Playwright 스크립트 내보내기 (다운로드)
export async function GET(_req: Request, ctx: RouteContext<"/api/macros/[id]/script">) {
  await connection();
  const { id } = await ctx.params;
  const macro = await getMacro(id);
  if (!macro) return json({ error: "매크로를 찾을 수 없어요." }, { status: 404 });
  if (macro.platform === "android") return json({ error: "앱 매크로는 스크립트로 내보낼 수 없어요." }, { status: 400 });
  const filename = `macro-${macro.id}.mjs`;
  return new Response(toPlaywrightScript(macro), {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
