# 진행 상황

다른 세션이나 Codex 가 이어받을 때 먼저 읽는 파일이다. 끝난 일은 지우고 지금 상태만 둔다. (마지막 갱신 2026-12-31)
계획 전체는 `PLAN.md`, 이 레포의 약속은 `CLAUDE.md` 에 있다.

## 지금 어디쯤

- 0.3.0 준비(12-31, 커밋·게시·배포 전): 읽지 못한 화면 파일, 구문 오류, include 밖 화면 파일을 통과로 말하지 않음. git 특수문자·하위 폴더 경로. 테마마다 값이 다른 토큰은 상대 색을 확실히 알 때만 자동 수정(`tools/ds-lint/theme-safety.ts`). `fettle-mcp` 0.1.3.
- DESIGN.md 받아 지키기 1차(12-18, 푸시·랜딩 배포·npm 0.2.0 게시 끝): `fettle import <id>`(oh-my-design 에서 받기, `--dry-run` `--force` `--css` `--from`)와 `fettle import --sync`. 소스는 `packages/cli/src/{import,design-md}.ts`, 시험 견본은 지어낸 `design-md.fixtures.test-util.ts`. 설계와 결정은 `docs/design-md-import.md`. 2차: 반경·글꼴 규칙, 컴포넌트 절 읽기, 어두운 테마 분리.
- 새 로고(12-16, 브랜치 feat/new-logo, 로컬 커밋만): 가로 묶음·심볼 SVG 는 `brand/`(MIT), 앱 머리줄은 `public/brand/fettle-lockup-cream.svg`(`.wb-logo img` 높이 32), 랜딩은 `landing/fettle-lockup-cream.svg`. 파비콘·apple-touch·og 교체(og 는 jpg, 앱 `public/og.jpg`), README 맨 위에 로고. 배포 전.
- 이름 변경(12-15, 로컬 커밋만): 제품 이름을 하네스에서 Fettle 로 전부 바꿈. 레포 `brainchildStudio/fettle`(GitHub 이름 변경은 따로), 앱 https://app.fettle.brainchild.studio, 소개 https://fettle.brainchild.studio, MCP `@brainchildstudio/fettle-mcp`(`packages/fettle-mcp`), 스타터 `.fettle/`(옛 `.harness/` 와 `HARNESS_PROJECT_DIR` 도 계속 읽음). 내부 식별자(`src/harness/`, `HARNESS`, 탭 슬러그 `harness`)는 그대로. 얼린 포폴 판 harness-v1.brainchild.studio 는 그대로.
- 공개 사이트: https://app.fettle.brainchild.studio 와 https://fettle.brainchild.studio (Vercel 개인 계정, 프로젝트 `ai-design-harness`). 레포는 비공개로 둔다.
- 위젯 39개: 금융 19, 우리 앱 5, 일상 5, 일 5, 쇼핑 5. 모두 우리가 처음부터 쓴 코드다. 분야마다 `src/widgets/<분야>/catalog.ts` 로 등록한다(`docs/widget-brief.md`).
- 받아 가는 것 둘: 토큰 내보내기, 위젯별 설치 명령(shadcn 레지스트리, `scripts/build-registry.mjs`, `/r/<분야>-<id>.json`, `prebuild` 에서 만들어진다). 검사기는 압축 파일 없이 플러그인과 `npx @brainchildstudio/fettle` 로 붙인다(12-31 스타터 zip 삭제).

- 컴포넌트 탭(12-03): 75개 데모(기본 11, 입력·선택 22, 피드백 11, 겹치는 층 9, 표시 11, 차트 11). 왼쪽 메뉴는 위젯 탭과 같은 `CategoryNav` 를 묶음(`componentGroups`) 단위로 재사용한다. 묶음마다 `src/catalog/components/<묶음>.ts`(데모는 `demo()` 로 늦게 불러옴), `src/ui/<묶음>.css`, `src/ui/group-<묶음>.ts`, `src/showcase/demos/<묶음>.tsx`. 번들 트리 흔들기를 위해 package.json 에 `sideEffects: ["**/*.css"]`. 차트는 라이브러리 없이 SVG(`src/ui/chart-kit.tsx`).
- 모바일(12-04): 435px 아래 격자는 행이 내용만큼 늘어(`.bento` `minmax(var(--row), auto)`) 카드가 안 잘린다. 터치 기기(`pointer: coarse`)에서만 버튼·칩의 누르는 영역을 가로세로 44px 로 넓힌다(`src/styles.css`). 남은 흠: 붙은 버튼끼리 넓힌 영역이 겹침, 세그먼트처럼 overflow 로 잘리는 틀 안은 44px 미만.

- 브랜드 보라(12-06, 미커밋): 개인 프리셋 포인트를 초록 #1f7a4d 에서 보라 #5b44a8 로(`src/tokens/engine.ts`, 어두운 테마는 엔진이 대비 보정). 파비콘·apple-touch-icon·og.png 교체(`public/`, `index.html` og 태그). 클레이 아이콘은 초록 기준 그림이라 `Icons.tsx` 의 `ART_HUE` 로 기준 색상각을 고정(보조색이 올리브로 돌아가는 흠). `pnpm clay tokens` 로 clay-tokens.json 갱신.

- 틀·탭·유리 결 다듬기(12-07, 미커밋): 탭 머리를 하나로 맞춤(`TabHead` 제목+한 줄 설명, 그 아래 `.sc-stagebar` 에 섹션 칩과 무대 설명, `src/showcase/Hero.tsx`·`src/app.tsx`·`showcase.css`). 프리셋 탭은 유리가 맨 앞이고 너비(컨테이너 쿼리 350·600·940)에 따라 점·번호·설명을 접어 잘리지 않는다(`StageTabs.tsx`). 다이얼 패널은 내보내기 버튼 위로 흐려지게(`SideSheet.tsx`). 클레이 보조색 규칙을 `claySecondaryHue`(주색 + 35도, `src/tokens/clay.ts`) 하나로 모아 화면 아이콘과 3D 토큰이 같은 색이다(올리브 흠 해결, `pnpm clay tokens` 로 다시 만듦). 유리·어두운 무대 전용 덧칠은 `.sc-stage[data-finish="glass"][data-theme="dark"]` 로 건다: 아이콘 받침(`--ic-stand`), `.tb-glyph`·`.ic-stat`, 하네스 출력 판(`.hx-console`). 관심 종목 타일은 등락색 테두리와 아래 빛으로 또렷하게(`watchlist.tsx`, 엔진 `--trend-*-soft`). 남은 흠: 기준 그림에 흰 바닥이 구워진 아이콘(종 등)은 어두운 받침에서 흰 타원이 보임, 토큰 탭 「대비 보정 밝게」 판은 밝은 테마 견본이라 흰 판 그대로.

- 개편 M0 (12-07, 미커밋): `/app` 작업대 쉘과 입구(`src/workbench/`, 머리줄 40·3단 232/828/348·상태줄 26, 쉘 변수 `--wb-*`). `src/main.tsx` 가 주소로 작업대(`workbench/boot`)와 쇼케이스(`boot-site`)를 갈라 불러옴. `vercel.json` 에 /app rewrite. 판 안은 빈 상태, 다음은 M1. 계획 `docs/overhaul/plan-B.md`.

## 기준 읽기 (12-15, 브랜치 feat/baseline-from-project, 로컬 커밋만)
- `ds-lint` 는 설치한 프로젝트의 토큰을 기준으로 삼는다(`tools/ds-lint/discover.ts`). 순서: config 의 `tokensCss` > 색 변수가 가장 많은 CSS(`:root`, Tailwind v4 `@theme`, `@import` 따라감) > DESIGN.md front matter(색 2개 이상) > 없음. 출력 첫 줄이 쓴 파일을 알린다(`기준: ...`).
- 기준이 없으면 색·토큰 검사는 꺼지고 안내를 한 번 보여 준다(훅은 세션마다 한 번). 하네스 자신은 `ds-lint.config.json` 의 `tokens: "builtin"`.
- 기본 규칙은 넷(색, 간격, 터치, 대비). 글 취향 규칙은 프리셋(`ko`, `brainchild`, `type`, `a11y`, `finance`, 정의는 `rules/presets.ts`)으로 두고 기본은 꺼짐.
- `packages/harness-mcp` 는 하네스 자체 컴포넌트·설정을 더 이상 굽지 않는다. 설치한 프로젝트가 기준(`HARNESS_PROJECT_DIR`).
- 주말 2 끝(12-15, 로컬 커밋만, 푸시 전): 이름은 Fettle. `brand.json` 한 곳에서 이름·명령·플러그인 id·npm 이름을 정하고 `pnpm plugin:build`(`scripts/build-plugin.mjs`)가 나머지를 만든다.
  - Claude Code 플러그인: `plugin/`(플러그인 본체, `plugin/dist/cli.mjs` 는 검사기까지 묶은 의존성 없는 파일로 커밋함), 레포 루트 `.claude-plugin/marketplace.json`. 설치 `claude plugin install fettle --marketplace brainchildStudio/harness`. PostToolUse(Write|Edit) 훅이 위반을 종료 코드 2 로 돌려준다. 소스는 `packages/cli/src`(`main`, `hook`, `init`, `check`, `brand`). `claude plugin validate` 통과(플러그인, 마켓플레이스).
  - `init`: 토큰을 찾아 `ds-lint.config.json`, `DESIGN.md`, `llms.txt` 생성, 있는 파일은 건너뜀. `init --app` 은 자리표시(구현 안 함).
  - PR 검사: `action/action.yml`(복합 액션, 바뀐 파일만, 댓글 하나 갱신). `design-check.yml` 과 `resolveBase` 의 `master` 폴백을 `main` 으로.
  - 검사기: 토큰 한 벌이 둘이면 폴더별 기준(`tokenScopes`), Tailwind v3 `tailwind.config` 색(`tailwind-config.ts`), `ds-mcp` 의 `get_tokens` 가 프로젝트 토큰, 스타터 훅에 `기준:` 줄, 파이프로 넘긴 `--json` 이 잘리던 것(`process.exit`) 고침.
  - 디자이너 검토 반영(12-15, 로컬 커밋만): 색 자동 수정은 거리 0.05 이하이고 색상이 15도 안일 때만(0.05~0.10 은 제안만, 그 위는 알리기만). `--x:` 선언과 그라데이션은 어느 모드에서도 안 고치고, 자기 자신을 가리키는 치환은 뺀다. 한 파일에서 서로 다른 색이 한 토큰으로 모이면 같은 색만 고친다. 파일 맨 위 `ds-tokens: 경로` 주석이나 `tokenScopes[].files` 로 파일마다 기준을 정하고, `init` 은 토큰 CSS 가 둘 이상이면 `주의:` 로 알린다. 대비 안내는 글자가 이미 흰색·검정이면 바탕을 고치라고 하고 통과하는 값을 보여 준다(큰 글자 3:1, `tools/ds-lint/contrast-guide.ts`). 토큰 쓰임은 이름으로 짐작(text/bg/line), `-rgb` 채널 변수는 자동 인식(`init` 이 `channelSuffix` 를 적음). 터치는 height 가 없으면 padding + 글자 크기 x 줄 높이로 어림. 시험은 `tools/ds-lint/review.test.ts`. 남은 것: brainchild 프리셋 분리, 글자 단계·간격 단위 추정, 새 규칙(radius, shadow), ds-decor 안내 반복.
  - 타입 검사는 `npx tsc -p tsconfig.node.json`(루트 `tsc --noEmit -p .` 는 `files: []` 라 아무것도 안 본다).
  - 남은 것: 플러그인에 MCP 는 안 넣었다(번들 1.3MB, `claude mcp add` 한 줄이 따로 있음). npm 게시 안 함. `palette.ts` 의 `TW_COLOR_VAR` 와 `hit-44` 토큰 확인은 그대로 둠(`!P.custom` 일 때만 켜짐).

## 작업대 한·영 (12-07)
- `src/workbench/i18n.ts`(`useT`, 키 `harness-lang`, `?lang=`), `labels.ts`(카탈로그·프리셋 영문). 프레임에는 `FrameState.lang` 으로 전달.
- 규칙 영문(12-07): `rules/rules.ts` 의 `titleEn/summaryEn/whyEn/howEn`, `GROUP_LABEL_EN`. 위반 메시지는 `Violation.messageEn/howEn`(tools/ds-lint 가 같은 값 보간으로 만듦), 스냅숏(`widget-lint.generated.ts`, `data.generated.ts`)에도 실려요. `aiPrompt` 는 `en` 인자로 영문판(항목 설명은 뺌). `llms.txt`·`DESIGN.md` 는 한국어 그대로.
- 한국어로 남는 것: 항목 설명, 프레임 안 위젯 예시 문구, 한국어 문구 규칙의 예시(`good/bad`), 토큰 내보내기 주석.

## 다음 할 일

1. M3 문서·마무리(사례 페이지, 포폴). M6 Figma 연결은 12-03 문서 탭 장까지 넣고 배포함.
2. 시연 영상(12-04 끝): 80초, 문서 탭 「처음이라면」 맨 위(`public/demo/`)와 work.brainchild.kr 하네스 케이스에 실음. 다시 찍기는 워크트리 `../ai-design-harness-video`(브랜치 `demo/video`)에서 `vite --port 5320` 띄우고 `node demo/record.mjs`(`ONLY=03-screen` 처럼 장면만) → `sh demo/assemble.sh`. 다이얼 장면은 공개 사이트를 찍는다.

## Figma 연결 (M6)

- 코드: `src/tokens/figma.ts`(다이얼 → 변수 명세, 넣기·읽기 스크립트, 읽은 값 → 다이얼), 왕복 테스트 `figma.test.ts`.
- 명령: `pnpm figma push "?preset=blue"` → `build/figma/push.js` 를 Figma MCP `use_figma` 로 실행. `pnpm figma pull` → `pull.js` 실행 결과를 json 으로 저장 → `pnpm figma read <json> "?기준"` 이 다이얼 주소를 준다.
- 컬렉션: 「하네스 원시」(52개), 「하네스 시맨틱」(27개, 밝게). 무료 플랜은 모드가 하나뿐이라 어둡게는 「하네스 시맨틱 어둡게」 컬렉션으로 따로 들어간다.
- 컴포넌트: `pnpm figma components` → `build/figma/components.js`(버튼 8변형, 배지, 입력칸, 카드, 목록 줄, 위젯 틀, 모두 변수에 묶임). 위젯 화면: `scripts/figma-capture-widgets.mjs`(generate_figma_design 캡처 ID 를 분야 수만큼 받고 헤드리스로 찍음, 변수와는 안 묶임).
- 12-04 컴포넌트 탭도 넣음: `pnpm figma components-extra` → `build/figma/components-extra.js`(스위치·체크박스·라디오·칩·세그먼트·슬라이더·셀렉트·검색창·알림 배너 4톤·토스트·툴팁·진행 막대·단계·아바타·페이지네이션·하단 탭바·다이얼로그·빈 화면·하단 CTA, 19종 모두 변수에 묶임, 버튼은 첫 묶음 인스턴스). 섹션 「하네스 컴포넌트 · 추가」(26:3)는 위쪽 y -1230. 75개 전체는 묶음별 캡처 여섯 장(19:3~24:3, y 3480 줄, `CAP_H=20000 node scripts/figma-capture-widgets.mjs … "?tab=components&preset=blue"`). Figma 에는 Pretendard 가 없어 Noto Sans KR 로 그려진다.
- 12-03 Figma 파일 정리: 「하네스」 페이지 위쪽 토큰 견본(5:30)·컴포넌트 섹션(9:2), 아래 위젯 캡처 다섯(7:2 금융, 8:2 우리 앱, 10:2 일상, 11:2 일, 12:2 쇼핑).
- 12-03 실측: Figma 계정 brainchild.idea@gmail.com(무료, View 좌석)의 임시 파일 `yWqDj42jDQEAOiI2QLlLba` 에 79개 넣음, 견본 판(노드 5:30) 변수 연결. Figma 에서 radius/2=6, accent/default=#e4572e 로 바꾸고 읽으니 그 두 값만 다이얼에 잡힘. View 좌석은 MCP 읽기가 한 달 20번이라 아껴 쓴다.

## 클레이 아이콘

- 12-03 정지 아이콘은 GPT 기준 그림을 투명 배경으로 딴 것(`public/clay/still/`, `scripts/clay-cutouts.ts`), 움직임은 CSS. 기준 그림은 개인 색으로 그렸고, 지금 주색과 개인 주색의 색상각 차이만큼 `hue-rotate` 로 돌려 브랜드 색을 따라간다(중성 부분은 그대로).
- Blender 도형 조합 3D(`tools/clay/`)는 실험으로 남김. 결이 기준 그림만 못해 화면에는 쓰지 않는다.
- 12-05 도형 `puffy`(부푼 외곽선) 추가: 외곽선 꼭짓점을 둥글게 깎고 베개 단면으로 부풀림, 테두리 잔주름(`pleat`), 꼭짓점 색 그라데이션(`gradient` 톤). 샘플 셋 `tools/clay/icons/puffy/`(로더가 읽지 않아 쇼케이스엔 안 나옴). 킬른 3D 아이콘을 이걸로 다시 만들 예정. 남은 것: 금융 12개를 puffy 로 옮길지, glb 내보내기는 킬른 쪽(clay-studio 내보내기)에서.

## 규칙

- 12개(`rules/rules.ts`). 12-03 `token/exists`(토큰 CSS 에 없는 `var(--이름)`) 추가. 해요체와 합쇼체는 앱마다 하나만 켜므로 한 앱에 켜지는 것은 11개.
- 12-04 검사기를 브라우저에서도 돌게 떼어 냄: 핵심은 `tools/ds-lint/core.ts`(node: 없음, 파서는 `host.ts` 로 꽂음), Node 는 `lint.ts`, 브라우저는 `browser.ts`(같은 `oxc-parser` 의 wasm 빌드). `.html` 은 `<style>`, `style=""`, `class=""`, 긴 줄표를 검사(`html.ts`). 헤드리스 크롬 대조는 `pnpm browser-lint`(위반 78 = 78).
- 정당한 지역 변수는 `ds-lint.config.json` 의 `tokenAllow` 로 예외 처리한다.

## 확인 명령

- `pnpm test`, `pnpm build`
- `pnpm ds-lint src`, `pnpm widgets:snapshot` (위젯별 규칙 검사, 결과를 커밋)
- `pnpm motion-audit` (위젯마다 실시간 갱신을 포함해 움직임 4가지 이상)
- 화면은 헤드리스로만 본다: `node scripts/shots.mjs <저장.png> "<쿼리>" 1440`

## 배포

소스는 올리지 않고 이 맥에서 빌드한 결과만 올린다.

```bash
vercel build --prod && vercel deploy --prebuilt --prod
```

## 하지 말 것

- 공개물에 실명 성을 쓰지 않는다. 만든 사람은 Jiyu, 연락처는 brainchild.idea@gmail.com.

## M2 규칙으로 검사 (/app/check)
- 붙여 넣기, 검사, 고치기가 실제 상태를 따라가요. 브라우저 ds-lint(oxc wasm)로 .tsx, .html 을 검사하고 자동 수정해요.
- 코드는 src/workbench/check/, 대조는 `pnpm check-lane`(화면 결과와 Node 결과 비교).
- 화면 탭은 예시 세 파일만 그려요. 임의 코드는 코드 탭만 나와요.
- 12-15 UX 점검 B1·B2: 내보내기 창은 `.wl-scrim` 행을 `minmax(0,1fr)` 로 묶어 긴 pre 가 창 안에서 스크롤돼요. 검사 길 머리줄 주 버튼은 빈 화면 「예시로 검사」, 입력 뒤 「검사」, 고칠 게 있으면 「자동 수정」, 남은 게 직접 고칠 것뿐이면 「직접 고치기 N건」. 잠긴 이유는 `.wb-why`(머리줄), `.ck-lock`(오른쪽 판)에 글자로 보여요. 눈 확인은 아직 못 했어요(둘러보기 토큰 내보내기 1280·390, 검사 빈 화면·자동 수정 뒤).

## MCP npm 패키지 (12-11)
- `@brainchildstudio/harness-mcp`, 소스 `packages/harness-mcp`, 빌드 `pnpm mcp:pack`. 컴포넌트·ds-lint 설정·llms.txt·DESIGN.md 를 굳혀 넣고, 문서의 레포 전용 표현은 MCP 도구 이름으로 바꿔 넣는다(대상이 사라지면 빌드가 멈춤).
- 배포: 버전을 올리고 `pnpm mcp:pack` 뒤 `packages/harness-mcp` 에서 `npm publish --access public`. 2FA 가 패스키라 일반 터미널에서 실행하고, npm 웹 Staged Packages 에서 승인해야 공개된다.
- 앱(app.harness) 배포는 이 폴더를 Vercel 프로젝트 `ai-design-harness` 에 링크해 위 `vercel build --prod && vercel deploy --prebuilt --prod`.
