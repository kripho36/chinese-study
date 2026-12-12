# 중국어 연습실 (모바일)

중국어 기말고사 대비용 개인 연습장. 종이에 먼저 쓰고, 앱에서 정답을 확인한 뒤 항목별로 자기채점합니다.
폰에서 앱처럼 설치해 쓰고, 한 번 열어 두면 인터넷 없이도 열립니다.

- UI: [Astryx](https://github.com/meta/astryx) (Meta의 React 디자인 시스템, matcha 테마) + React 19 + htm
- 빌드 결과는 `index.html` 파일 하나 (약 3.7MB, 외부 CDN 없음)
- 계정·서버·광고·분석 도구 없음. 기록은 기기 브라우저(localStorage)에만 저장

## 폰에 설치하기

1. 폰 브라우저로 이 사이트 주소를 엽니다 (GitHub Pages 주소: `https://<아이디>.github.io/<저장소 이름>/`).
2. **아이폰**: Safari → 아래쪽 공유 버튼 → **홈 화면에 추가**
3. **안드로이드**: Chrome → 오른쪽 위 ⋮ → **홈 화면에 추가** 또는 **앱 설치**
4. 홈 화면 아이콘으로 한 번 열어 두면 그다음부터는 비행기 모드에서도 열립니다.

## 기록 옮기기 (PC ↔ 폰)

자동 동기화는 없습니다. **설정 → 백업 파일 저장**으로 JSON을 받고, 다른 기기에서 **설정 → 백업 불러오기**를 누르세요.
(폰에서는 "카톡·드라이브로 보내기"로 바로 보낼 수도 있습니다.)

## 기능

| 탭 | 내용 |
|---|---|
| 오늘 | 복습할 때가 된 항목 + 새 항목으로 오늘 훈련 구성 (기본 18개) |
| 과별 | 1·2·3·4·6·7과, 해음문화. 단어 회상(뜻→중국어 / 중국어→뜻 / 듣고 쓰기), 개념 확인(선택형), 서술형 쓰기, 단어 검색·발음 듣기 |
| 오답 | 틀리거나 헷갈린 항목만 모아 다시 쓰기. 간화자·병음·성조·어순·뜻·힌트로 거르기 |
| 실전 | 선택형 18 + 서술형 12 = 30문항. 다 푼 뒤 한꺼번에 채점. 문제지 인쇄 |
| 설정 | 훈련 개수, 시험일(D-day), 설치 방법, 백업/복원, 음성 테스트, 내 카드 추가, 자료와 범위 |

복습 간격: 다시 연습 10분 → 일부 헷갈림 1일 → 혼자 정확히 1·3·7·14일.
힌트나 정답을 먼저 본 답, 음성이 없어 듣지 못한 답은 "혼자 정확히"로 기록할 수 없습니다.

## 한계 (꼭 읽기)

- 연습문항 60개는 기출 **유형**을 참고해 새로 만든 문제입니다. 실제 시험 문제나 교사 공식 정답이 아닙니다.
- 해음문화 학습지 원문은 찾지 못해 비워 두었습니다. 확인한 내용은 "내 카드 추가"로 넣으세요.
- 7과 단어 학습지·정리 학습지는 빈칸 양식이라, 빈칸의 답(병음·뜻·중국어 문장)은 앱이 채운 것입니다. 교재와 대조하세요.
- 서술형은 자기채점입니다. AI 필기 인식이나 자동 채점이 아닙니다.
- 발음 듣기는 기기에 설치된 중국어 음성(TTS)을 씁니다. 없으면 들리지 않습니다.

## 개발

Node 20 이상만 있으면 됩니다. `npm install` 필요 없음.

```bash
node tools/build.cjs      # src/ + vendor/ → index.html, sw.js
node --test tests/        # 학습 로직 테스트 (18개)
```

```
index.html              빌드 결과 (직접 고치지 말 것)
sw.js                   빌드 결과: 오프라인 캐시 (src/sw.js가 원본)
manifest.webmanifest    PWA 설치 정보
icons/                  앱 아이콘
src/app.mjs             화면 (Astryx 컴포넌트, htm 템플릿)
src/logic.mjs           학습 로직 (DOM 없음, 테스트 대상)
src/data.json           카드 215개 + 연습문항 60개 + 자료 설명
src/app.css             앱 전용 스타일 (Astryx 토큰 사용)
src/shell.html          HTML 틀 + 모듈 로더
src/sw.js               서비스워커 원본
vendor/modules.json     react, react-dom, htm, @astryxdesign/core 0.7.22, theme-matcha, lucide-react ES 모듈 (esm.sh에서 받아 둔 것)
vendor/bare-imports.json   'react' 같은 이름 → 모듈 경로
vendor/astryx-matcha.css   Astryx reset + 기본 + matcha 테마 CSS
tools/build.cjs         번들러 없는 빌드 스크립트
tests/logic.test.mjs    node:test 테스트
```

Claude Code로 고칠 때는 [`CLAUDE.md`](CLAUDE.md)의 규칙을 따릅니다.
