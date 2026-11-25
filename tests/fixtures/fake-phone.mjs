// 테스트용 가짜 안드로이드 휴대폰 + 가짜 헬스장 예약 앱.
// agent/lib/device.mjs 와 같은 메서드를 갖고, 화면 트리(XML)와 getevent 줄을 흉내 냅니다.
const W = 1080;
const H = 2400;
const PKG = "kr.example.gym";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function createFakePhone() {
  const app = { screen: "launcher", fields: { name: "", pw: "" }, focus: null, picked: null, bookings: [], favorite: 0, scrolled: false };
  let listener = null;
  let clock = 1000;
  const log = [];

  function nodes() {
    const n = (attrs, children = []) => ({ attrs, children });
    const root = (kids) => n({ class: "android.widget.FrameLayout", package: PKG, bounds: [0, 0, W, H] }, kids);
    if (app.screen === "launcher") return n({ class: "android.widget.FrameLayout", package: "com.android.launcher", bounds: [0, 0, W, H] }, []);
    if (app.screen === "login")
      return root([
        n({ class: "android.widget.TextView", text: "헬스장 로그인", bounds: [80, 200, 1000, 300] }),
        n({ class: "android.widget.EditText", id: "kr.example.gym:id/name", text: app.fields.name, focused: app.focus === "name", clickable: true, bounds: [80, 400, 1000, 520] }),
        n({ class: "android.widget.EditText", id: "kr.example.gym:id/pw", text: "•".repeat(app.fields.pw.length), password: true, focused: app.focus === "pw", clickable: true, bounds: [80, 560, 1000, 680] }),
        n({ class: "android.widget.Button", id: "kr.example.gym:id/login", text: "로그인", clickable: true, bounds: [80, 760, 1000, 880] }),
      ]);
    if (app.screen === "classes")
      return root([
        n({ class: "android.widget.TextView", text: "수업 선택", bounds: [80, 200, 800, 300] }),
        // 글자도 id 도 없는 그림 버튼 (위치로만 누를 수 있음)
        n({ class: "android.widget.ImageView", clickable: true, bounds: [920, 200, 1040, 320] }),
        n({ class: "androidx.recyclerview.widget.RecyclerView", bounds: [0, 400, W, 2200] }, [
          n({ class: "android.view.ViewGroup", clickable: true, bounds: [0, 400, W, 600] }, [n({ class: "android.widget.TextView", text: "리포머 07:00", bounds: [80, 450, 900, 550] })]),
          ...(app.scrolled
            ? [n({ class: "android.view.ViewGroup", clickable: true, bounds: [0, 620, W, 820] }, [n({ class: "android.widget.TextView", text: "매트 19:00", bounds: [80, 670, 900, 770] })])]
            : []),
        ]),
      ]);
    if (app.screen === "confirm")
      return root([
        n({ class: "android.widget.TextView", text: `${app.picked} 예약할까요?`, bounds: [80, 300, 1000, 400] }),
        n({ class: "android.widget.Button", id: "kr.example.gym:id/btn_book", text: "예약하기", clickable: true, bounds: [80, 1800, 1000, 1950] }),
      ]);
    return root([n({ class: "android.widget.TextView", id: "kr.example.gym:id/result", text: `예약 완료: ${app.picked}`, bounds: [80, 300, 1000, 400] })]);
  }

  function xml() {
    let out = '<?xml version="1.0" encoding="UTF-8"?><hierarchy rotation="0">';
    const walk = (node, idx) => {
      const a = node.attrs;
      const [l, t, r, b] = a.bounds;
      out += `<node index="${idx}" text="${esc(a.text || "")}" resource-id="${esc(a.id || "")}" class="${a.class}" package="${a.package || PKG}" content-desc="${esc(a.desc || "")}" clickable="${!!a.clickable}" enabled="true" focused="${!!a.focused}" password="${!!a.password}" bounds="[${l},${t}][${r},${b}]"`;
      if (!node.children.length) out += " />";
      else {
        out += ">";
        node.children.forEach(walk);
        out += "</node>";
      }
    };
    walk(nodes(), 0);
    return out + "</hierarchy>";
  }

  function hit(x, y) {
    let best = null;
    const walk = (node) => {
      const [l, t, r, b] = node.attrs.bounds;
      if (x >= l && x < r && y >= t && y < b) {
        if (node.attrs.clickable) best = node;
        node.children.forEach(walk);
      }
    };
    walk(nodes());
    return best;
  }

  function act(x, y) {
    const n = hit(x, y);
    log.push(["tap", Math.round(x), Math.round(y), n?.attrs.text || n?.attrs.id || n?.attrs.class]);
    if (!n) return;
    const a = n.attrs;
    if (a.id === "kr.example.gym:id/name") app.focus = "name";
    else if (a.id === "kr.example.gym:id/pw") app.focus = "pw";
    else if (a.id === "kr.example.gym:id/login" && app.fields.name && app.fields.pw === "secret1") app.screen = "classes";
    else if (a.class === "android.widget.ImageView") app.favorite++;
    else if (app.screen === "classes" && a.class === "android.view.ViewGroup") {
      app.picked = n.children[0].attrs.text;
      app.screen = "confirm";
    } else if (a.id === "kr.example.gym:id/btn_book") {
      app.bookings.push({ who: app.fields.name, cls: app.picked });
      app.screen = "done";
    }
  }

  const hex = (v) => v.toString(16).padStart(8, "0");
  function emit(lines) {
    for (const [type, code, value] of lines) {
      clock += 0.008;
      listener?.(`[ ${clock.toFixed(6)}] /dev/input/event2: ${type.padEnd(12)} ${code.padEnd(20)} ${value}`);
    }
  }
  const raw = (x, y) => [Math.round((x / W) * 1079), Math.round((y / H) * 2399)];

  const device = {
    serial: "FAKE01",
    wakeUp: async () => {},
    screenSize: async () => ({ width: W, height: H, rotation: 0 }),
    rotation: async () => 0,
    touchRange: async () => ({ path: "/dev/input/event2", minX: 0, maxX: 1079, minY: 0, maxY: 2399 }),
    dumpUi: async () => {
      await new Promise((r) => setTimeout(r, 30));
      return xml();
    },
    streamGetevent: (onLine) => {
      listener = onLine;
      return { stop: () => (listener = null) };
    },
    launchApp: async (pkg) => {
      if (pkg === PKG) {
        app.screen = "login";
        app.focus = null;
      }
    },
    stopApp: async () => {},
    tap: async (x, y) => act(x, y),
    swipe: async (x1, y1, x2, y2) => {
      log.push(["swipe", x1, y1, x2, y2]);
      if (app.screen === "classes" && y2 < y1 && Math.abs(x2 - x1) < 50) app.scrolled = true;
      else if (Math.abs(x2 - x1) < 5 && Math.abs(y2 - y1) < 5) act(x1, y1);
    },
    key: async (...codes) => {
      for (const c of codes) {
        if (c === 67 && app.focus) app.fields[app.focus] = app.fields[app.focus].slice(0, -1);
        if (c === 4) app.screen = app.screen === "confirm" ? "classes" : app.screen;
      }
    },
    typeText: async (t) => {
      if (app.focus) app.fields[app.focus] += t;
    },
    listPackages: async () => [PKG],
  };

  // 사람 손가락 흉내: getevent 줄을 보내고 화면을 바꿉니다.
  const user = {
    async tap(x, y, holdMs = 80) {
      const [rx, ry] = raw(x, y);
      emit([["EV_ABS", "ABS_MT_TRACKING_ID", hex(7)], ["EV_ABS", "ABS_MT_POSITION_X", hex(rx)], ["EV_ABS", "ABS_MT_POSITION_Y", hex(ry)], ["EV_KEY", "BTN_TOUCH", "DOWN"], ["EV_SYN", "SYN_REPORT", hex(0)]]);
      clock += holdMs / 1000;
      emit([["EV_ABS", "ABS_MT_TRACKING_ID", "ffffffff"], ["EV_KEY", "BTN_TOUCH", "UP"], ["EV_SYN", "SYN_REPORT", hex(0)]]);
      act(x, y);
      await new Promise((r) => setTimeout(r, 250));
    },
    async swipe(x1, y1, x2, y2) {
      const [a, b] = raw(x1, y1);
      emit([["EV_ABS", "ABS_MT_TRACKING_ID", hex(8)], ["EV_ABS", "ABS_MT_POSITION_X", hex(a)], ["EV_ABS", "ABS_MT_POSITION_Y", hex(b)], ["EV_KEY", "BTN_TOUCH", "DOWN"], ["EV_SYN", "SYN_REPORT", hex(0)]]);
      for (let i = 1; i <= 5; i++) {
        const [px, py] = raw(x1 + ((x2 - x1) * i) / 5, y1 + ((y2 - y1) * i) / 5);
        emit([["EV_ABS", "ABS_MT_POSITION_X", hex(px)], ["EV_ABS", "ABS_MT_POSITION_Y", hex(py)], ["EV_SYN", "SYN_REPORT", hex(0)]]);
        clock += 0.04;
      }
      emit([["EV_ABS", "ABS_MT_TRACKING_ID", "ffffffff"], ["EV_KEY", "BTN_TOUCH", "UP"], ["EV_SYN", "SYN_REPORT", hex(0)]]);
      await device.swipe(x1, y1, x2, y2, 300);
      await new Promise((r) => setTimeout(r, 250));
    },
    /** 키보드로 글자 입력 (getevent 에는 안 보임) */
    async type(text) {
      app.fields[app.focus] += text;
      await new Promise((r) => setTimeout(r, 300));
    },
  };

  return { device, user, app, log, PKG };
}
