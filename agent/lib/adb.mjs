// adb 명령 도우미. 안드로이드 SDK platform-tools 의 adb 를 씁니다 (PATH 또는 ADB 환경 변수).
import { execFile, spawn } from "node:child_process";

export const ADB = process.env.ADB || "adb";

export function adb(args, { serial, timeoutMs = 20000, maxBuffer = 16 * 1024 * 1024 } = {}) {
  const full = serial ? ["-s", serial, ...args] : args;
  return new Promise((resolve, reject) => {
    execFile(ADB, full, { timeout: timeoutMs, maxBuffer, encoding: "utf8" }, (err, stdout, stderr) => {
      if (err) {
        const msg = (stderr || err.message || "").trim();
        if (err.code === "ENOENT") reject(new Error("adb 를 찾지 못했어요. Android platform-tools 를 설치하고 PATH 에 넣어 주세요."));
        else reject(new Error(msg || "adb 명령 실패"));
        return;
      }
      resolve(stdout);
    });
  });
}

export const shell = (serial, cmd, opts) => adb(["shell", cmd], { serial, ...opts });

/** 쉘에 넘길 문자열을 작은따옴표로 감쌉니다. */
export const q = (s) => "'" + String(s).replace(/'/g, `'\\''`) + "'";

/** `adb devices -l` 결과 → [{ serial, state, model }] */
export function parseDevices(out) {
  return out
    .split("\n")
    .slice(1)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [serial, state, ...rest] = l.split(/\s+/);
      const info = Object.fromEntries(rest.filter((p) => p.includes(":")).map((p) => p.split(":")));
      return { serial, state, model: (info.model || info.device || serial).replace(/_/g, " ") };
    })
    .filter((d) => d.serial && !d.serial.startsWith("*"));
}

export async function listDevices() {
  return parseDevices(await adb(["devices", "-l"], { timeoutMs: 8000 }));
}

/** `wm size` → { width, height } (Override size 가 있으면 그걸 씁니다) */
export function parseWmSize(out) {
  const over = /Override size:\s*(\d+)x(\d+)/.exec(out);
  const phys = /Physical size:\s*(\d+)x(\d+)/.exec(out);
  const m = over || phys;
  if (!m) throw new Error("화면 크기를 읽지 못했어요.");
  return { width: Number(m[1]), height: Number(m[2]) };
}

/** 지금 화면 방향 0~3 (0 = 세로 기본) */
export async function rotation(serial) {
  const out = await shell(serial, "dumpsys input | grep -m1 SurfaceOrientation").catch(() => "");
  const m = /SurfaceOrientation:\s*(\d)/.exec(out);
  return m ? Number(m[1]) : 0;
}

/** 지금 방향 기준 화면 크기(px) */
export async function screenSize(serial) {
  const size = parseWmSize(await shell(serial, "wm size"));
  const r = await rotation(serial);
  return r % 2 === 1 ? { width: size.height, height: size.width, rotation: r } : { ...size, rotation: r };
}

/** `getevent -pl` 에서 터치스크린의 좌표 범위를 찾습니다. */
export function parseTouchRange(out) {
  const devices = out.split(/\nadd device \d+: /).map((chunk) => chunk.replace(/^add device \d+: /, ""));
  for (const d of devices) {
    const path = d.split("\n")[0].trim();
    const x = /ABS_MT_POSITION_X\s*:\s*value -?\d+, min (-?\d+), max (-?\d+)/.exec(d);
    const y = /ABS_MT_POSITION_Y\s*:\s*value -?\d+, min (-?\d+), max (-?\d+)/.exec(d);
    if (x && y) return { path, minX: +x[1], maxX: +x[2], minY: +y[1], maxY: +y[2] };
  }
  return null;
}

export async function touchRange(serial) {
  const r = parseTouchRange(await shell(serial, "getevent -pl"));
  if (!r) throw new Error("터치스크린을 찾지 못했어요.");
  return r;
}

/** 화면 요소 트리(uiautomator XML)를 가져옵니다. 1~2초 걸려요. */
export async function dumpUi(serial) {
  const out = await adb(["exec-out", "uiautomator dump /sdcard/ddalkak-ui.xml >/dev/null 2>&1; cat /sdcard/ddalkak-ui.xml"], {
    serial,
    timeoutMs: 15000,
  });
  const start = out.indexOf("<?xml");
  if (start < 0) throw new Error("화면 정보를 읽지 못했어요. 화면이 켜져 있고 잠금이 풀려 있는지 확인해 주세요.");
  return out.slice(start);
}

export async function listPackages(serial) {
  const out = await shell(serial, "pm list packages -3");
  return out
    .split("\n")
    .map((l) => l.trim().replace(/^package:/, ""))
    .filter(Boolean)
    .sort();
}

export async function hasPackage(serial, pkg) {
  const out = await shell(serial, `pm list packages ${q(pkg)}`).catch(() => "");
  return out.split("\n").some((l) => l.trim() === `package:${pkg}`);
}

export const input = {
  tap: (serial, x, y) => shell(serial, `input tap ${Math.round(x)} ${Math.round(y)}`),
  swipe: (serial, x1, y1, x2, y2, ms) =>
    shell(serial, `input swipe ${Math.round(x1)} ${Math.round(y1)} ${Math.round(x2)} ${Math.round(y2)} ${Math.round(ms)}`),
  key: (serial, ...codes) => shell(serial, `input keyevent ${codes.join(" ")}`),
  /** 영문·숫자·기호만 됩니다. 한글은 typeText 가 ADBKeyBoard 로 보냅니다. */
  text: (serial, s) => shell(serial, `input text ${q(s.replace(/ /g, "%s"))}`),
};

export const ADB_KEYBOARD = "com.android.adbkeyboard";

/** 글자를 입력합니다. 한글 등 ASCII 가 아닌 글자는 ADBKeyBoard 앱이 있어야 해요. */
export async function typeText(serial, text) {
  if (!text) return;
  if (/^[\x20-\x7e]*$/.test(text)) {
    await input.text(serial, text);
    return;
  }
  if (!(await hasPackage(serial, ADB_KEYBOARD))) {
    throw new Error("한글 입력에는 휴대폰에 ADBKeyBoard 앱이 필요해요 (도우미 안내 참고).");
  }
  const ime = (await shell(serial, "settings get secure default_input_method")).trim();
  const target = `${ADB_KEYBOARD}/.AdbIME`;
  if (ime !== target) await shell(serial, `ime enable ${target}; ime set ${target}`);
  try {
    const b64 = Buffer.from(text, "utf8").toString("base64");
    await shell(serial, `am broadcast -a ADB_INPUT_B64 --es msg ${q(b64)}`);
    await new Promise((r) => setTimeout(r, 300));
  } finally {
    if (ime && ime !== target && ime !== "null") await shell(serial, `ime set ${q(ime)}`).catch(() => {});
  }
}

export async function launchApp(serial, pkg) {
  await shell(serial, `monkey -p ${q(pkg)} -c android.intent.category.LAUNCHER 1`);
}

/** 화면이 꺼져 있으면 켜고 잠금 화면을 넘깁니다 (비밀번호 잠금은 못 풀어요). */
export async function wakeUp(serial) {
  const st = await shell(serial, "dumpsys power | grep -m1 mWakefulness").catch(() => "");
  if (!/Awake/.test(st)) await input.key(serial, 224); // KEYCODE_WAKEUP
  await shell(serial, "wm dismiss-keyguard").catch(() => {});
}

/** 터치 이벤트 줄을 계속 받아 옵니다 (getevent -lt). */
export function streamGetevent(serial, onLine) {
  const p = spawn(ADB, ["-s", serial, "shell", "getevent", "-lt"], { stdio: ["ignore", "pipe", "pipe"] });
  let buf = "";
  p.stdout.setEncoding("utf8");
  p.stdout.on("data", (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      onLine(buf.slice(0, i).replace(/\r$/, ""));
      buf = buf.slice(i + 1);
    }
  });
  return { stop: () => p.kill(), process: p };
}
