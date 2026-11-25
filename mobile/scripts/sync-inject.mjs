// 웹페이지에 주입할 스크립트를 앱 코드(문자열)로 만듭니다.
// 선택자/재생기는 크롬 확장과 같은 파일을 씁니다. 확장 쪽 파일을 고치면 `npm run sync-inject` 를 다시 실행하세요.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const files = {
  SELECTOR_JS: "extension/selector.js",
  PLAYER_JS: "extension/player.js",
  RECORDER_JS: "mobile/inject/recorder.js",
};

let out = "// 자동 생성 파일입니다. 직접 고치지 말고 `npm run sync-inject` 를 실행하세요.\n";
for (const [name, path] of Object.entries(files)) {
  out += `\n// ${path}\nexport const ${name} = ${JSON.stringify(read(path))};\n`;
}
writeFileSync(join(here, "..", "src", "inject", "page-scripts.ts"), out);
console.log("src/inject/page-scripts.ts 갱신");
