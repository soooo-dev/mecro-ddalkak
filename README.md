# 매크로 딸깍

한 번 해 보이면, 다음부터는 딸깍. 웹페이지 조작을 녹화해 예약 매크로로 만드는 Next.js 웹앱입니다.

## 웹사이트 매크로와 휴대폰 앱 매크로

새 매크로 화면에서 **웹사이트** 또는 **휴대폰 앱**을 고를 수 있어요. 둘 다 같은 서버에 저장되고 같은 목록·상세 화면에서 관리해요.

- 웹사이트: 크롬 확장이 녹화·실행·예약해요 (아래 내용).
- 휴대폰 앱(안드로이드), 추천: 휴대폰에 **딸깍 도우미 앱**(`android/`, 접근성 서비스)을 설치하면 휴대폰 안에서 녹화·실행·예약해요. PC 가 필요 없어요. APK 는 GitHub Actions(`.github/workflows/android.yml`)가 빌드해서 [android-latest 릴리스](https://github.com/soooo-dev/mecro-ddalkak/releases/tag/android-latest)에 올려요. 자세한 내용은 [android/README.md](android/README.md).
- 휴대폰 앱(안드로이드), PC 연결: PC에서 켜는 **휴대폰 도우미**(`agent/`, Node.js + adb)가 USB로 연결한 휴대폰의 앱 조작을 녹화·실행·예약해요. 웹앱이 `GET /api/agent` 로 zip 을 내려주고, 도우미는 `http://127.0.0.1:17345` 에서 이 웹앱 주소의 요청만 받아요. 자세한 방식과 한계는 [agent/README.md](agent/README.md).
- `mobile/` 의 Expo 앱(매크로 딸깍을 휴대폰 앱으로 쓰는 버전)은 보류 중이라 화면에서 꺼 두었어요.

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

zip 은 `GET /api/extension` 이 `extension/` 폴더로 그때그때 만들어요. 받는 웹앱 주소를 manifest 의 `bridge.js` 대상에 자동으로 넣어 주니, 어느 주소에 배포해도 따로 고칠 필요가 없어요. (개발 중에는 저장소의 `extension/` 폴더를 바로 불러와도 돼요.)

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

## 데이터 저장

매크로와 실행 기록은 기본으로 서버의 `data/macros.json` 파일 하나에 저장해요 (`.gitignore` 에 포함). 다른 위치를 쓰려면 `MACRO_DATA_FILE` 환경 변수에 경로를 주세요. 비밀번호 같은 비밀 변수는 서버에 저장하지 않고 확장에만 보관합니다.

### Vercel 배포

1. [vercel.com/new](https://vercel.com/new) 에서 이 저장소를 Import 하고 그대로 Deploy (설정 변경 없음).
2. 프로젝트의 Storage 탭에서 **Upstash (Redis)** 를 만들어 연결하고 다시 배포하세요. `KV_REST_API_URL` / `KV_REST_API_TOKEN` (또는 `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) 이 있으면 저장소가 자동으로 Redis 로 바뀝니다.
3. Redis 없이 배포하면 `/tmp` 에 임시 저장돼서 화면은 동작하지만, 서버 인스턴스가 바뀌면 매크로가 사라져요.
4. 확장 프로그램은 `https://*.vercel.app` 주소를 이미 인식해요. 직접 연결한 도메인을 쓰면 `extension/manifest.json` 의 bridge 주소에 추가해야 해요.

## 아직 안 되는 것

- iframe 안의 요소 녹화·실행
- 새 창이나 팝업으로 넘어가는 흐름
- 크롬 웹 스토어 등록 (지금은 개발자 모드로 직접 로드)
- 크롬이 꺼져 있을 때의 예약 실행

## 테스트

```bash
npm run test:e2e
npm run test:agent    # 휴대폰 도우미: 가짜 휴대폰으로 녹화 → 재생 → 예약, 로컬 서버 보안 (몇 초)
```

`test:e2e` 는 확장을 띄운 헤드리스 Chromium 과 가짜 필라테스 예약 사이트로 녹화 → 저장 → 실행 → 실패 보고 → 예약 실행 → 내보낸 스크립트 실행까지 확인해요 (약 2분). 이어서 휴대폰 앱 매크로도 웹 화면 → 도우미 → 가짜 휴대폰으로 녹화 → 저장 → 실행 → 예약까지 확인해요. 테스트 데이터는 임시 폴더에 저장돼서 `data/` 를 건드리지 않아요.

Playwright 는 `package.json` 의존성에 없어요. 테스트는 미리 설치된 `playwright` 를 씁니다. 내 PC에서 돌릴 때는 먼저 `npm install --no-save playwright && npx playwright install chromium` 을 해 주세요.

## 클라우드에서 개발하기

Claude 클라우드 세션의 **"매크로 딸깍"** 환경에서 개발할 수 있어요. 그 환경에는 Node 와 헤드리스 Chromium·Playwright 가 있어서 `npm install`, `npm run dev`, `npm run test:e2e` 가 그대로 돌아갑니다.

클라우드 세션은 화면이 없는 리눅스라 내 브라우저에서 직접 녹화해 보는 건 안 돼요. 실제 녹화·예약 실행은 내 PC 크롬에 확장을 로드해서 확인하세요.
