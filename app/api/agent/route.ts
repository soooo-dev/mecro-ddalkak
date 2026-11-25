import { promises as fs } from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { createZip } from "@/lib/zip";

// 휴대폰 도우미(agent/)를 zip 으로 내려줍니다.
// 지금 접속한 웹앱 주소를 config.json 에 넣어서, 도우미가 이 웹앱의 요청만 받게 합니다.
const FILES = [
  "ddalkak-agent.mjs",
  "README.md",
  "lib/adb.mjs",
  "lib/device.mjs",
  "lib/gestures.mjs",
  "lib/player.mjs",
  "lib/recorder.mjs",
  "lib/schedule.mjs",
  "lib/server.mjs",
  "lib/steps.mjs",
  "lib/ui-tree.mjs",
];

function originOf(request: Request): string | null {
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host || !/^[\w.-]+(:\d+)?$/.test(host) || !/^https?$/.test(proto)) return null;
  return `${proto}://${host}`;
}

// Windows 에서 더블클릭으로 켜는 파일
const START_BAT = "@echo off\r\nchcp 65001 >nul\r\ncd /d %~dp0\r\nnode ddalkak-agent.mjs\r\npause\r\n";

export async function GET(request: Request) {
  await connection();
  const dir = path.join(process.cwd(), "agent");
  const files = await Promise.all(
    FILES.map(async (name) => ({ name: `ddalkak-phone-helper/${name}`, data: await fs.readFile(path.join(dir, name)) })),
  );
  const origin = originOf(request);
  files.push(
    { name: "ddalkak-phone-helper/config.json", data: Buffer.from(JSON.stringify({ appOrigins: origin ? [origin] : [] }, null, 2)) },
    { name: "ddalkak-phone-helper/start-windows.bat", data: Buffer.from(START_BAT) },
  );
  return new Response(new Uint8Array(createZip(files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="ddalkak-phone-helper.zip"',
      "Cache-Control": "no-store",
    },
  });
}
