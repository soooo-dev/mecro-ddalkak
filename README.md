# 매크로 딸깍

한 번 해 보이면, 다음부터는 딸깍. 웹페이지 조작을 녹화해 예약 매크로로 만드는 Next.js 웹앱입니다.

## 요구 사항

- Node.js 20 이상
- 크롬(또는 크로미움 계열 브라우저). 녹화·실행·예약은 크롬 확장이 하기 때문에 웹앱만으로는 동작하지 않아요.

## 실행

```bash
npm install
npm run dev   # http://localhost:3000
```

녹화와 실행은 크롬 확장 프로그램이 내 브라우저에서 합니다. 그래서 로그인된 상태 그대로 예약할 수 있어요.

1. http://localhost:3000/macros/new 를 열면 확장이 없을 때 설치 안내가 떠요. **확장 프로그램 받기 (.zip)** 로 받아 압축을 풀어요.
2. 크롬에서 `chrome://extensions` 열기 → 오른쪽 위 **개발자 모드** 켜기 → **압축해제된 확장 프로그램 로드** → `ddalkak-extension` 폴더 선택
3. 설치되면 녹화 화면이 새로고침 없이 알아보고 **녹화 시작** 버튼이 켜져요.

zip 은 `GET /api/extension` 이 `extension/` 폴더로 그때그때 만들어요. 받는 웹앱 주소를 manifest 의 `bridge.js` 대상과 `app-origin.json` 에 자동으로 넣어 주니, 어느 주소에 배포해도 따로 고칠 필요가 없어요. 확장은 `app-origin.json` 에 적힌 주소(포트까지 같은)의 웹앱 명령만 따라요. (개발 중에는 저장소의 `extension/` 폴더를 바로 불러와도 돼요. 이때는 `app-origin.json` 이 비어 있어서 내 PC 의 `localhost` / `127.0.0.1` 페이지만 믿어요.)

## 동작 방식

| 단계 | 하는 일 |
| --- | --- |
| 녹화 | 새 탭에서 사용자가 직접 한 클릭·입력·목록 선택·Enter 를 단계로 기록 (`extension/recorder.js`). 요소마다 선택자 후보를 여러 개 저장해서 사이트가 조금 바뀌어도 찾아요 (`extension/selector.js`). 비밀번호 값은 저장하지 않고 변수로 바꿔요. |
| 확인·저장 | 단계 이름/값 수정, 삭제, 매번 바뀌는 값은 변수로 지정 후 저장 (`POST /api/macros`) |
| 실행 | 확장이 새 탭을 열어 단계를 차례로 실행하고, 진행 상황을 웹앱에 실시간으로 보내요 (`extension/player.js`, `background.js`). 결과는 `POST /api/macros/[id]/runs` 로 기록돼요. |
| 예약 실행 | 한 번 / 매일 / 매주 요일·시각. 확장의 `chrome.alarms` 로 실행하니 그 시각에 크롬이 켜져 있어야 해요. |
| 내보내기 | `GET /api/macros/[id]/script` 로 단독 실행되는 Playwright 스크립트(.mjs)를 받아요. |

## 구조

- `app/` 페이지, `app/api/macros/` API
- `components/ui/` 공통 컴포넌트, `components/macro/`, `components/record/` 화면별 컴포넌트
- `lib/types.ts` 공용 데이터 모델
- `lib/extension.ts` 웹앱 ↔ 확장 통신 (`window.postMessage` ↔ `extension/bridge.js`)
- `lib/macro/` 저장소(`store.ts`, v1은 `data/macros.json` 파일), 입력 검증, Playwright 내보내기
- `extension/` 크롬 확장 (Manifest V3, 빌드 없이 바로 로드)
- 색은 `app/globals.css`의 토큰으로만 정의합니다 (라이트/다크 자동).

## 접근 제한

- `DDALKAK_PASSWORD` 가 있으면 매크로 화면과 API 는 로그인(`/login`)한 브라우저에서만 쓸 수 있어요. 첫 화면(`/`)만 공개예요. 쿠키에는 비밀번호가 아니라 해시가 들어가고, 비밀번호를 바꾸면 기존 로그인이 풀려요.
- 확장 프로그램은 같은 크롬의 로그인 쿠키로 실행 결과를 보고해요. 그래서 예약 실행을 쓰는 크롬에서 한 번 로그인해 두세요.
- API 는 CORS 를 열지 않고, 다른 사이트에서 온 쓰기 요청(Origin 이 다른 POST/PUT/DELETE)은 403 으로 막아요 (`proxy.ts`).

## 데이터 저장

매크로와 실행 기록은 기본으로 서버의 `data/macros.json` 파일 하나에 저장해요 (`.gitignore` 에 포함). 다른 위치를 쓰려면 `MACRO_DATA_FILE` 환경 변수에 경로를 주세요. 비밀번호 같은 비밀 변수는 서버에 저장하지 않고 확장에만 보관합니다.

### Vercel 배포

1. [vercel.com/new](https://vercel.com/new) 에서 이 저장소를 Import 하고, Environment Variables 에 **`DDALKAK_PASSWORD`** (접근 비밀번호)를 넣고 Deploy. 비밀번호 없이 Vercel 에 올리면 주소를 아는 누구나 매크로를 볼 수 있어서 화면과 API 가 잠겨요.
2. 프로젝트의 Storage 탭에서 **Upstash (Redis)** 를 만들어 연결하고 다시 배포하세요. `KV_REST_API_URL` / `KV_REST_API_TOKEN` (또는 `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) 이 있으면 저장소가 자동으로 Redis 로 바뀝니다.
3. Redis 없이 배포하면 `/tmp` 에 임시 저장돼서 화면은 동작하지만, 서버 인스턴스가 바뀌면 매크로가 사라져요.
4. 확장 프로그램은 배포한 웹앱의 **매크로 만들기 화면에서 받은 zip** 으로 설치하세요. 그 주소만 믿도록 설정돼 있어요. 주소(도메인)를 바꾸면 zip 을 다시 받아 설치해야 해요.

## 아직 안 되는 것

- iframe 안의 요소 녹화·실행
- 새 창이나 팝업으로 넘어가는 흐름
- 크롬 웹 스토어 등록 (지금은 개발자 모드로 직접 로드)
- 크롬이 꺼져 있을 때의 예약 실행

## 테스트

```bash
npm run test:e2e
```

확장을 띄운 헤드리스 Chromium 과 가짜 필라테스 예약 사이트로 녹화 → 저장 → 실행 → 실패 보고 → 예약 실행 → 내보낸 스크립트 실행까지 확인해요 (약 2분). `tests/e2e-security.mjs` 는 접근 비밀번호, 다른 사이트 요청 차단, 가짜 웹앱 페이지 명령 거부, 예약 비밀번호 유지, 멈춘 실행 정리를 확인해요. 테스트 데이터는 임시 폴더에 저장돼서 `data/` 를 건드리지 않아요.

Playwright 는 `package.json` 의존성에 없어요. 테스트는 미리 설치된 `playwright` 를 씁니다. 내 PC에서 돌릴 때는 먼저 `npm install --no-save playwright && npx playwright install chromium` 을 해 주세요.

## 클라우드에서 개발하기

Claude 클라우드 세션의 **"매크로 딸깍"** 환경에서 개발할 수 있어요. 그 환경에는 Node 와 헤드리스 Chromium·Playwright 가 있어서 `npm install`, `npm run dev`, `npm run test:e2e` 가 그대로 돌아갑니다.

클라우드 세션은 화면이 없는 리눅스라 내 브라우저에서 직접 녹화해 보는 건 안 돼요. 실제 녹화·예약 실행은 내 PC 크롬에 확장을 로드해서 확인하세요.
