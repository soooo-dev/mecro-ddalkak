// 녹화기·재생기가 쓰는 기기 조작 묶음. 테스트에서는 가짜 기기로 바꿔 끼웁니다.
import * as a from "./adb.mjs";

export function adbDevice(serial) {
  return {
    serial,
    wakeUp: () => a.wakeUp(serial),
    screenSize: () => a.screenSize(serial),
    rotation: () => a.rotation(serial),
    touchRange: () => a.touchRange(serial),
    dumpUi: () => a.dumpUi(serial),
    streamGetevent: (onLine) => a.streamGetevent(serial, onLine),
    launchApp: (pkg) => a.launchApp(serial, pkg),
    stopApp: (pkg) => a.shell(serial, `am force-stop ${a.q(pkg)}`),
    tap: (x, y) => a.input.tap(serial, x, y),
    swipe: (x1, y1, x2, y2, ms) => a.input.swipe(serial, x1, y1, x2, y2, ms),
    key: (...codes) => a.input.key(serial, ...codes),
    typeText: (text) => a.typeText(serial, text),
    listPackages: () => a.listPackages(serial),
  };
}

export const KEY = { BACK: 4, ENTER: 66, DEL: 67, MOVE_END: 123 };
