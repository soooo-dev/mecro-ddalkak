# 매크로 딸깍 모바일 앱 (보류 중)

> 지금은 쓰지 않아요. 첫 화면의 웹/앱 선택과 `/app` 안내 페이지(`app/_mobile-app`, Next 가 라우팅하지 않는 폴더)도 꺼 두었어요. 휴대폰 앱을 자동화하는 매크로는 `agent/`(PC 연결 도우미)가 맡아요.

Expo(React Native) 앱입니다. 예약 사이트를 앱 안 브라우저(WebView)로 열어서, 사용자가 누른 동작을 단계로 기록하고 그대로 다시 실행해요. 매크로는 웹앱과 같은 서버(`/api/macros`)에 저장되니 웹에서 만든 매크로도 앱에 보이고, 반대도 마찬가지예요.

## 실행

```bash
cd mobile
npm install
npx expo start
```

휴대폰에 Expo Go 를 설치하고 QR 코드를 찍으면 열려요 (PC와 같은 와이파이). 앱 오른쪽 위 **설정**에서 웹앱 주소를 바꿀 수 있어요. 기본값은 `https://mecro-ddalkak.vercel.app` 입니다.

## 구조

| 파일 | 하는 일 |
| --- | --- |
| `App.tsx`, `src/nav.ts` | 화면 이동 (목록 → 녹화 / 상세 / 설정) |
| `src/screens/RecordScreen.tsx` | 주소 입력 → WebView 녹화 → 단계 확인·저장 |
| `src/screens/MacroScreen.tsx` | 단계 보기, 실행할 때 쓸 값(비밀번호 등) 입력, 실행·삭제 |
| `src/run/runner.ts` | 단계 실행 순서 (크롬 확장의 `runMacro` 와 같은 규칙) |
| `src/run/RunView.tsx` | WebView 로 단계를 하나씩 실행하고 진행 상황 표시, 결과를 서버에 기록 |
| `inject/recorder.js` | WebView 용 레코더 (`window.ReactNativeWebView.postMessage` 로 단계 전송) |
| `src/inject/page-scripts.ts` | 페이지에 넣는 스크립트 문자열 (자동 생성) |

선택자(`extension/selector.js`)와 재생기(`extension/player.js`)는 크롬 확장과 같은 파일을 씁니다. 그 파일들이나 `inject/recorder.js` 를 고치면 `npm run sync-inject` 로 `page-scripts.ts` 를 다시 만들어 주세요. 데이터 모델은 웹앱의 `lib/types.ts` 를 그대로 가져와요.

## 확인

```bash
npx tsc --noEmit            # 타입 검사
npm run test:mobile         # (저장소 루트에서) 휴대폰 화면 흉내로 녹화 → 재생 확인
```

## 아직 안 되는 것

- 정해진 시각 예약 실행 (휴대폰은 백그라운드에서 브라우저를 돌리기 어려워서, 예약은 웹·크롬 확장이 맡아요)
- 스토어 배포 (지금은 Expo Go 로 열기. 설치 파일은 `npx eas-cli build` 로 만들 수 있어요)
- iframe 안의 요소, 새 창으로 넘어가는 흐름
