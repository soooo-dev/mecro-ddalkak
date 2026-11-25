# 매크로 딸깍

한 번 해 보이면, 다음부터는 딸깍. 웹페이지 조작을 녹화해 예약 매크로로 만드는 Next.js 웹앱입니다.

```bash
npm install
npm run dev   # http://localhost:3000
```

## 화면

| 경로 | 내용 |
| --- | --- |
| `/` | 랜딩 |
| `/macros` | 내 매크로 목록 |
| `/macros/new` | 녹화 흐름: 시작 페이지 → 녹화 → 단계 확인·저장 (`?ext=0` 확장 미설치 화면, `?import=1` 녹화 결과 가져오기) |
| `/macros/[id]` | 매크로 상세: 단계, 실행(변수 입력), 예약 실행, Playwright 내보내기 |

## 구조

- `app/` 페이지
- `components/ui/` 공통 컴포넌트 (Button, Card, Badge, Input, Switch)
- `components/macro/`, `components/record/` 화면별 컴포넌트
- `lib/types.ts` 공용 데이터 모델
- `lib/mock-data.ts` 목업 데이터 (`listMacros`, `getMacro`) — 엔진/API 연결 시 교체
- `components/record/use-mock-extension.ts`, `components/macro/use-mock-run.ts` — 확장 프로그램 연동 목업
- 색은 `app/globals.css`의 토큰으로만 정의합니다 (라이트/다크 자동).
