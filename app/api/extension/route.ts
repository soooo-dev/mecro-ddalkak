import { promises as fs } from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { createZip } from "@/lib/zip";

// 크롬 확장 프로그램을 zip 으로 내려줍니다.
// 지금 접속한 웹앱 주소를 manifest 의 bridge 대상에 넣어서, 어디에 배포해도 바로 연결되게 합니다.
const FILES = ["manifest.json", "app-origin.json", "background.js", "selector.js", "recorder.js", "player.js", "bridge.js", "popup.html", "popup.js"];

function appOrigin(request: Request): string | null {
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host || !/^[\w.-]+(:\d+)?$/.test(host) || !/^https?$/.test(proto)) return null;
  return `${proto}://${host}`;
}

export async function GET(request: Request) {
  await connection();
  const dir = path.join(process.cwd(), "extension");
  const files = await Promise.all(
    FILES.map(async (name) => ({ name: `ddalkak-extension/${name}`, data: await fs.readFile(path.join(dir, name)) })),
  );
  const manifestFile = files.find((f) => f.name.endsWith("manifest.json"))!;
  const manifest = JSON.parse(manifestFile.data.toString("utf8"));
  const origin = appOrigin(request);
  // 크롬 match pattern 은 포트를 쓰지 않습니다.
  const pattern = origin && `${origin.replace(/:\d+$/, "")}/*`;
  const bridge = manifest.content_scripts.find((c: { js: string[] }) => c.js.includes("bridge.js"));
  if (pattern && bridge && !bridge.matches.includes(pattern)) bridge.matches.push(pattern);
  manifestFile.data = Buffer.from(JSON.stringify(manifest, null, 2));
  // 확장은 이 주소(포트까지 같은)의 웹앱 명령만 따릅니다.
  const originFile = files.find((f) => f.name.endsWith("app-origin.json"))!;
  originFile.data = Buffer.from(JSON.stringify({ origins: origin ? [origin] : [] }, null, 2));

  return new Response(new Uint8Array(createZip(files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="ddalkak-extension.zip"',
      "Cache-Control": "no-store",
    },
  });
}
