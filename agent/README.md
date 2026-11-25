# 매크로 딸깍 휴대폰 도우미

PC에 연결한 **안드로이드** 휴대폰의 앱 조작을 녹화하고, 그대로 다시 실행하고, 정해진 시각에 예약 실행해요.
웹앱(매크로 딸깍)의 **새 매크로 → 휴대폰 앱** 화면이 이 도우미를 불러 씁니다.

## 준비

1. 휴대폰: 설정 → 휴대전화 정보 → 소프트웨어 정보 → 빌드번호 7번 누르기 → 개발자 옵션 → **USB 디버깅** 켜기
2. PC: adb(Android platform-tools)와 Node.js 20 이상 설치
   - Windows: `winget install Google.PlatformTools OpenJS.NodeJS.LTS`
   - Mac: `brew install android-platform-tools node`
3. 켜기: Windows 는 `start-windows.bat` 더블클릭, Mac/리눅스는 이 폴더에서 `node ddalkak-agent.mjs`
4. USB로 휴대폰을 연결하고, 휴대폰에 뜬 'USB 디버깅 허용'에서 **허용**

도우미는 `http://127.0.0.1:17345` 에서만 열리고, `config.json` 의 웹앱 주소(받은 곳)와 localhost 에서 온 요청만 받아요.
다른 주소를 더 허용하려면 `DDALKAK_APP_ORIGIN=https://내주소 node ddalkak-agent.mjs`.

## 동작 방식

| | 하는 일 |
| --- | --- |
| 녹화 | `adb shell getevent` 로 손가락 동작(탭·길게 누르기·밀기·뒤로 가기)을 받고, 누르기 직전 화면을 `uiautomator dump` 로 읽어 무엇을 눌렀는지(글자, resource-id, 설명) 기억해요. 글자도 id 도 없는 버튼은 화면 위치(비율)로 기억해요. |
| 글자 입력 | 키보드 입력은 getevent 로 안 보여서, 화면을 다시 읽어 입력란 글자가 바뀐 것으로 알아내요. 비밀번호 칸은 값을 저장하지 않고 변수로 바꿔요. |
| 실행 | 앱을 새로 띄우고(`am force-stop` 후 실행) 단계마다 화면에서 요소를 찾아 `input tap/swipe/text` 로 눌러요. 못 찾으면 그 단계에서 멈추고 웹앱에 실패를 보고해요. |
| 예약 | 예약 목록과 변수 값(비밀번호 포함)은 이 PC의 `~/.ddalkak-agent/schedules.json` 에만 저장돼요. 그 시각에 도우미가 켜져 있어야 해요. |

## 한계

- 안드로이드만 돼요. 아이폰은 Mac + Xcode(WebDriverAgent)가 있어야 해서 아직 안 돼요.
- 화면을 읽는 데 1~2초 걸려요. 녹화할 때 너무 빨리 연달아 누르면 이전 화면 기준으로 기록될 수 있어요.
- 한글 입력은 휴대폰에 [ADBKeyBoard](https://github.com/senzhk/ADBKeyBoard) 앱이 있어야 해요 (영문·숫자는 그냥 돼요).
- 게임 엔진·그림으로만 된 화면, 보안 키패드, 캡차, 화면 캡처를 막은 앱은 요소를 못 읽어요 (위치 누르기만 가능).
- 화면 잠금(비밀번호/패턴)은 못 풀어요. 예약 실행 때는 잠금을 '없음/밀기'로 두거나 화면이 켜져 있어야 해요.
- 각 앱의 이용약관을 지키는 범위에서 써 주세요.
