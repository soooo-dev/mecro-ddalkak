#!/usr/bin/env node
// 매크로 딸깍 휴대폰 도우미. PC에 연결한 안드로이드 휴대폰의 앱 조작을 녹화·실행·예약합니다.
// 실행: node ddalkak-agent.mjs   (Node.js 20 이상, adb 필요)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listDevices } from "./lib/adb.mjs";
import { VERSION, createAgentServer } from "./lib/server.mjs";

export const PORT = Number(process.env.DDALKAK_AGENT_PORT || 17345);

const here = dirname(fileURLToPath(import.meta.url));
let config = {};
try {
  config = JSON.parse(readFileSync(join(here, "config.json"), "utf8"));
} catch {}
const appOrigins = [...(config.appOrigins || []), ...(process.env.DDALKAK_APP_ORIGIN || "").split(",")].map((s) => s.trim()).filter(Boolean);

const { server } = createAgentServer({ appOrigins });
server.listen(PORT, "127.0.0.1", async () => {
  console.log(`매크로 딸깍 휴대폰 도우미 ${VERSION}`);
  console.log(`  http://127.0.0.1:${PORT} 에서 기다리는 중`);
  if (appOrigins.length) console.log(`  연결할 웹앱: ${appOrigins.join(", ")}`);
  try {
    const d = await listDevices();
    if (!d.length) console.log("  아직 연결된 휴대폰이 없어요. USB 디버깅을 켜고 연결해 주세요.");
    for (const x of d) console.log(`  휴대폰: ${x.model} (${x.serial}) ${x.state === "device" ? "연결됨" : x.state === "unauthorized" ? "휴대폰에서 'USB 디버깅 허용'을 눌러 주세요" : x.state}`);
  } catch (e) {
    console.log("  " + e.message);
  }
  console.log("  이 창을 닫으면 도우미가 꺼져요. 예약 실행도 이 창이 켜져 있어야 돼요.");
});
server.on("error", (e) => {
  if (e.code === "EADDRINUSE") console.error(`이미 도우미가 켜져 있어요 (포트 ${PORT}).`);
  else console.error(e.message);
  process.exit(1);
});
