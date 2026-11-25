import { connection } from "next/server";
import { createMacro, listMacros } from "@/lib/macro/store";
import { errorResponse, json, options } from "@/lib/macro/http";

export async function GET() {
  await connection();
  return json({ macros: await listMacros() });
}

export async function POST(request: Request) {
  try {
    const macro = await createMacro(await request.json());
    return json({ macro }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}

export const OPTIONS = options;
