import { connection } from "next/server";
import { deleteMacro, getMacro, updateMacro } from "@/lib/macro/store";
import { errorResponse, json, options } from "@/lib/macro/http";

export async function GET(_req: Request, ctx: RouteContext<"/api/macros/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const macro = await getMacro(id);
  if (!macro) return json({ error: "매크로를 찾을 수 없어요." }, { status: 404 });
  return json({ macro });
}

export async function PUT(request: Request, ctx: RouteContext<"/api/macros/[id]">) {
  try {
    const { id } = await ctx.params;
    const macro = await updateMacro(id, await request.json());
    if (!macro) return json({ error: "매크로를 찾을 수 없어요." }, { status: 404 });
    return json({ macro });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/macros/[id]">) {
  const { id } = await ctx.params;
  const ok = await deleteMacro(id);
  if (!ok) return json({ error: "매크로를 찾을 수 없어요." }, { status: 404 });
  return json({ ok: true });
}

export const OPTIONS = options;
