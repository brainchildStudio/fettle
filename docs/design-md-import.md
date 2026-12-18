# DESIGN.md 받아 지키기: oh-my-design 연결 설계

조사일 2026-12-18 · 기준 커밋 e95295d (brainchildStudio/fettle) · 상태: 1차 구현함(`fettle import`, `--sync`). 반경·글꼴 규칙, 컴포넌트 절 읽기, 어두운 테마 분리는 2차

## 0. 결론

- **결정 (2026-12-18)**: 1차는 `import` 와 `--sync` 만 구현했어요. 브랜드 원래 값의 대비 미달은 오류로 두고 안내해요. 겹치는 이름이나 이미 있는 값은 가장 보수적으로(덮어쓰지 않고 멈추거나 기존 값을 지키고 경고) 처리했어요. 아래 열린 질문의 답은 10절에 적었어요.

- **DESIGN.md 를 루트에 두기만 해도 지금 Fettle 이 색·글자 크기·간격을 읽어요.** oh-my-design(이하 OmD) 621개 중 620개가 지금 파서로 기준이 돼요(못 읽는 1개는 supabase, 색 1개).
- 하지만 이때 기준은 "가상"이에요. CSS 변수가 없어서 Fettle 은 가까운 토큰 이름만 알려 주고 자동 수정을 못 해요. 토큰과 정확히 같은 색(#ffffff)도 "토큰에 없는 색"으로 잡혀 Claude 가 고칠 길이 없어요.
- 그래서 권장은 **`fettle import <id>`**: DESIGN.md 를 받아 루트에 두고, 거기서 토큰 CSS(`--color-*`, `--text-*`, `--space-*`, `--radius-*`, `--font-*`)를 만들어 자동 수정과 token/exists 를 켜요. **DESIGN.md 가 원본, CSS 는 생성물**이에요.
- 반경·글꼴은 지금 규칙이 없어요. 1차는 CSS 변수로만 내보내고, 규칙(radius/scale, font/family)은 2차로 미뤄요.
- 브랜드 자신의 대비 미달(주색 짝의 38%)과 상표·글꼴 재배포 문제는 import 할 때 안내문으로 알려요.

## 1. 지금 Fettle 이 토큰을 읽는 곳

| 단계 | 파일 | 하는 일 |
|---|---|---|
| 훅 입구 | `packages/cli/src/hook.ts` | PostToolUse(Write\|Edit). `.tsx?`·`.css` 만 검사, 매번 `loadConfig(root)`(캐시 없음), 위반이면 exit 2 |
| 설정 | `tools/ds-lint/lint.ts` `loadConfig` | `ds-lint.config.json` 에 `tokensCss`·`tokenVars` 가 있으면 자동 탐색 생략. 없으면 탐색 결과로 typeScale·spaceStep 을 채우고 사용자 값이 이김 |
| 자동 탐색 | `tools/ds-lint/discover.ts:2` | 순서: 설정 `tokensCss` > 색 변수가 가장 많은 CSS(`:root`, Tailwind v4 `@theme`) > `tailwind.config` theme.colors > **DESIGN.md 머리말** > 없음 |
| DESIGN.md 분기 | `tools/ds-lint/discover.ts:124-128` | 깊이 1 이하, 대소문자 무시. 색 2개 이상이면 `kind: "design-md"` |
| 머리말 파서 | `tools/ds-lint/tokens-read.ts:166` `parseFrontMatter` | 중첩 맵과 문자열 값만. `- ` 목록 줄과 `#` 주석은 건너뜀. 177행에서 `\s+#.*$` 를 따옴표 풀기 전에 잘라서 `'0 0 0 1px #8ac0ff'` 같은 값이 깨짐(컴포넌트 칸에서만 생김) |
| 토큰 뽑기 | `tools/ds-lint/tokens-read.ts:206` `designMdTokens` | `colors`(평탄화, `{colors.x}` 참조 풀기, 알파 색 버림, `--color-<경로>`), `typography.*.fontSize`(3개 이상이면 typeScale), `spacing`(숫자만이면 px, 최대공약수가 1~8 이면 spaceStep) |
| 이름 규칙 | `tools/ds-lint/tokens-read.ts:120-122` | `TYPE_NOT` 에 `line\|height\|weight\|...` 가 있어 `--text-headline` 같은 이름은 글자 단계에서 빠짐 |
| 규칙 끄기 | `tools/ds-lint/core.ts:57,59` | design-md 기준이면 `token/exists` 꺼짐. spaceStep 이 없으면 `space/scale` 꺼짐 |
| 안내 문구 | `tools/ds-lint/profile.ts:98-99`, `detect.ts:149-153` | 가상 기준이면 "가까운 토큰 이름" 안내, 자동 수정 없음 |
| init | `packages/cli/src/init.ts:144,179` | 파일을 `wx`(덮어쓰기 금지)로 씀. 기준이 design-md 면 DESIGN.md 를 새로 만들지 않음 |
| MCP | `tools/ds-mcp/core.ts` `getTokens` | builtin 이 아니면 프로젝트 토큰(DESIGN.md 색 포함)을 돌려줌 |
| 명령 | `packages/cli/src/main.ts:38-61` | init·lint·check·hook·--version. **import 는 여기 새 case** |

- CLI 와 ds-lint 에는 지금 네트워크 호출(`fetch(`)이 없어요. import 가 첫 네트워크 기능이 돼요.
- 읽지 않는 것: `rounded`, `fontFamily`, `fontWeight`, `lineHeight`, `letterSpacing`, `fonts`, `components`, `omitted`.

## 2. 두 형식 대조표

OmD DESIGN.md v3(spec `spec/design-md-v3.md`, Google `design.md` 호환 상위 형식) 머리말 키 기준이에요.

| OmD 키 | 예 (toss / karrot) | 지금 Fettle | import 뒤 (안) |
|---|---|---|---|
| `name` | `Toss` / `Karrot` | 안 읽음 | 생성 CSS 머리 주석·안내문에 씀 |
| `description` | toss 만 있음 (621개 중 1개) | 안 읽음 | 안 씀 |
| `colors.<role>` | `primary: '#3182f6'`, 8계열×10단계 / 15개 | **읽음** (`--color-<경로>`) | 그대로 + 실제 CSS 변수로 내보냄 |
| `colors` 안 `{colors.x}` 참조 | 일부 | 읽음(풀어서) | 그대로 |
| `typography.<role>.fontSize` | `t5: 17px` / `title: 24px` | **읽음** (typeScale) | `--text-<role>` + 설정 typeScale |
| `typography.<role>.fontFamily` | toss 의 h1~body-small 만 / karrot 없음 | 안 읽음 | `--font-<role>` (정보용) |
| `typography.<role>.fontWeight` | `600` / `700` | 안 읽음 | 안 씀(2차 후보) |
| `typography.<role>.lineHeight` | `1.5` / karrot 는 본문 글에만 | 안 읽음 | 안 씀 |
| `rounded.<key>` | `button-large: 14px` / `full: 9999px` | 안 읽음 | `--radius-<key>`, 규칙은 2차 |
| `spacing.<key>` | `lg: 16` (단위 없음) / `section: 64` | **읽음** (spaceStep) | `--space-<key>` px + 설정 spaceStep |
| `components.<name>.*` | `tds-button: {backgroundColor, textColor, rounded: 16px, height: 56px, typography: '17px / 600', pressed: 자유 글}` | 안 읽음 | 1차는 안 씀. 허용 목록 반영은 열린 질문 |
| `omitted` | `- section: spacing, reason: ...` (173개) | 안 읽음 | 해당 규칙을 끄고 안내문에 이유를 적음 |
| `fonts.roles` | `sans: Toss Product Sans` / `sans: System` | 안 읽음 | `--font-<role>` 만들 때 씀 |
| `fonts.faces.<family>` | `distribution: none-asserted`, 증거 등급 | 안 읽음 | 재배포 가능 여부 판단에 씀 |
| `fonts.faces.*.substitutes.<script>` | latin IBM Plex Sans, hangul Pretendard Variable | 안 읽음 | 대체 글꼴 스택에 씀 |
| `fonts.safeDefaults.<script>` | hangul Noto Sans KR | 안 읽음 | 안내문에만 (스택에 안 넣음, OmD 규칙과 같게) |
| `typesetting` | 621개 중 0개 | 안 읽음 | 무시 |
| 본문 `### Known Gaps` | toss: 흰 글자/#3182f6 = 3.71:1 | 안 읽음 | 대비 미달 짝을 안내문에 옮김 |
| `reference.json` (GitHub 만) | `primary_color`(로고 색), `verification_v2.claims` 207개 | 없음 | **안 씀** (사이트 raw 로는 안 옴, primary_color 는 UI 주색이 아님) |

Fettle 자신의 DESIGN.md(`fettle init` 이 쓰는 것)는 `colors: key: "#hex"`, `typography: t<px>: fontSize`, `spacing: s1..s8` 로, OmD 의 부분집합이에요. 같은 파서로 둘 다 읽혀요.

## 3. 실측

### 3.1 받는 법

- `https://oh-my-design.kr/<id>/design.md` (또는 `/DESIGN.md`) → 200, `text/markdown`. 없는 id 는 404 `text/plain`.
- 사이트판은 GitHub 원본 끝에 꼬리말이 붙어요: `---` 다음 `Source: https://oh-my-design.kr/design-systems/<id> · Raw twin of references/<id>/DESIGN.md` 와 `npx oh-my-design-cli@latest` 설치 권유 한 줄.
- `https://oh-my-design.kr/llms.txt` 에 id 621개와 주소가 다 있어요. id 확인용 목록으로 쓸 수 있어요. 등급(verified_v2 454, partial 86, legacy 81)은 합계만 있고 파일별 등급은 raw 에도 `reference.json` 에도 안 나와요. llms.txt 는 "Use verified_v2 references for public demos" 라고 적어요.
- OmD 공식 흐름도 "DESIGN.md 를 받아 프로젝트 루트에 둔다"예요. Fettle 탐색 위치(루트, 깊이 1 이하)와 맞아요.

### 3.2 카탈로그 621개를 Fettle 파서로 돌린 결과

| 항목 | 값 |
|---|---|
| 머리말 있음 | 621 / 621 |
| `designMdTokens` 가 null | 1 (supabase, 색 1개) |
| 색 값 | 8489개, 전부 6자리 hex(일부 대문자), 8488개 남음. 파일당 중앙값 13, 최대 92(toss), 40 넘는 파일 4개 |
| 최상위 키 출현 | name 621, colors 621, rounded 621, typography 617, components 615, fonts 554, spacing 455, omitted 173, description 1, typesetting 0 |
| fontSize | 3931개 전부 px |
| fontFamily 가 역할에 붙은 파일 | 1 (toss) |
| lineHeight | 단위 없음 2598, px 249 |
| `TYPE_NOT` 에 걸리는 역할 이름 | 25개 파일, 38개 (headline, overline, subline, timeline 등) |
| typeScale 생김 | 479 파일 (길이 중앙값 6, 최대 21) |
| spaceStep 생김 | 439 파일: 4→217, 2→111, **1→83**(사실상 검사 안 됨), 8→20, 5→7, 3→1 |
| spacing 값 | 전부 단위 없는 숫자 |
| `omitted` 의 section | spacing 166, components 6, typography 4 |
| rounded | 621 전부 px 또는 rem, `9999px` 220개. 자주 쓰는 키 sm·md·lg·full·none·pill·card·control |
| fonts.roles 키 | sans 326, display 166, ui 103, mono 92, body 76, fallback 32 |
| 많이 쓰는 글꼴 | Pretendard 109, Pretendard Variable 40, Inter 40, Noto Sans TC/JP 29, Roboto 24 |
| substitutes 있는 파일 | 2, safeDefaults 1 |
| 주색 짝(primary/on-primary) 대비 4.5:1 미달 | 235개 중 **89 (38%)** |
| 컴포넌트 배경/글자 짝 미달 | 2080개 중 423 (20%) |
| 컴포넌트 글자 크기가 역할 단계 밖 | 479개 중 136 파일 |
| 컴포넌트 padding 이 간격 단계 밖 | 439개 중 216 파일 |
| 색 이름에 `dark` | 147 파일 (on-dark, teal-dark 등). 테마 구조는 없음 |
| 케밥이 아닌 키 | 2 파일 (megastudy `selectGrade-color-uv1`, queenit `base_gray_gray1000`) |

### 3.3 실제 lint 시험 (임시 폴더, 레포 밖)

| 상황 | 결과 |
|---|---|
| toss DESIGN.md 만 | 기준 "DESIGN.md 머리말 (색 92개...)", 켜짐: 색·대비·터치·간격·글자. `#999` → "muted(#8b95a1) 가까워요" 제안만. 13px·15px·10px·6px 는 **안 잡힘**(toss 단계가 촘촘하고 step 2). 위반 7, 자동 수정 0. `#ffffff` 도 "토큰에 없는 색" |
| toss 주버튼 그대로(흰 글자/#3182f6, 17px/600) | **contrast/aa error 3.71:1** + color/token-only 2건. 브랜드 공식 버튼이 오류로 나옴 |
| karrot DESIGN.md 만 | 글자 단계(14,16,24,34,42,48)로 13→14, 15→16 자동 수정, 간격 10→12, 6→8 자동 수정(경고). 위반 11, 자동 수정 4 |
| toss DESIGN.md + `src/tokens.css`(색 변수 4개) | 기준이 tokens.css 로 바뀌고 **DESIGN.md 는 통째로 무시**. "꺼짐: 간격(간격 변수 없음)", 글자 단계도 사라짐. 색 자동 수정은 됨(`var(--color-muted)` [자동 수정]) |
| toss DESIGN.md + 생성 CSS 견본(`--color-*` 4, `--text-*` 5, `--space-*` 4) | 켜짐: 색·대비·터치·간격·글자. 글자 단계 (14,16,17,36) 로 13px·15px 오류. **`--text-headline: 22px` 는 TYPE_NOT 에 걸려 단계에서 빠짐** |

여기서 나온 설계 조건:

1. 자동 수정을 켜려면 실제 CSS 변수가 있어야 해요.
2. CSS 가 하나라도 생기면 DESIGN.md 는 무시되므로, 생성 CSS 에 색·글자·간격을 **빠짐없이** 넣거나 설정에 typeScale·spaceStep 을 직접 써야 해요.
3. 역할 이름을 그대로 `--text-<role>` 로 쓰면 일부가 빠져요. 이름을 고치거나 설정 typeScale 로 못 박아야 해요.

## 4. 매핑 규칙

### 4.1 색

- `colors.<경로>` → `--color-<경로>`. 경로의 `.` 과 `_`, 대문자 경계는 `-` 로, 전부 소문자(`base_gray_gray1000` → `--color-base-gray-gray1000`).
- `{colors.x}` 참조는 값으로 풀되, 생성 CSS 에서는 `var(--color-x)` 로 남겨 관계를 보존해요.
- 알파 색(`rgba(...)`)은 지금처럼 버리고 안내문에 "투명 색 N개는 넣지 않았어요"로 셈만 알려요.
- 이름이 겹치면(정규화 뒤 같은 이름) 뒤 것에 `-2` 를 붙이고 경고해요.
- `reference.json` 의 `primary_color` 는 로고 색이라 쓰지 않아요.

### 4.2 글자 크기

- `typography.<role>.fontSize` → `--text-<role>`. 역할 이름이 `TYPE_NOT` 에 걸리면 `--text-<role>` 대신 `--text-r-<role>` 처럼 바꾸지 말고, **설정 `typeScale` 에 숫자 단계를 직접 써서** 이름과 무관하게 단계가 잡히게 해요. 변수 이름은 원래 역할 이름을 지켜요(개발자가 찾기 쉽게).
- 크기가 3개 미만이면 typeScale 을 쓰지 않고 type/scale 을 켜지 않아요.
- 컴포넌트의 `typography: '17px / 600'` 줄임 표기는 1차에서 읽지 않아요. 열린 질문 Q5.

### 4.3 간격

- 단위 없는 숫자는 px 로: `spacing.lg: 16` → `--space-lg: 16px`.
- 설정 `spaceStep` 은 최대공약수가 2~8 일 때만 써요. **1 이면 쓰지 않고** "간격 단계가 1px 이라 검사하지 않아요"라고 알려요(83개 파일).
- `omitted` 에 spacing 이 있으면(166개) 간격 변수를 만들지 않고 space/scale 을 켜지 않아요. **빈칸을 추측해 채우지 않는 게 OmD 원칙**이라 Fettle 도 따라요. 안내문에 OmD 가 적은 reason 을 옮겨요.

### 4.4 반경

- `rounded.<key>` → `--radius-<key>`. rem 은 16px 기준으로 px 로 바꾸되 원래 값은 주석으로 남겨요.
- `9999px`·`full`·`pill` 은 "알약"으로 따로 표시해 단계 계산에서 빼요.
- 1차는 변수만. radius/scale 규칙은 2차(아래 7절).

### 4.5 글꼴 (빈칸·대체 글꼴 처리)

OmD 는 글꼴을 세 층으로 나눠요: 브랜드 글꼴, 측정으로 고른 대체 글꼴(`substitutes`, 라벨 "substitute, not the brand face"), 안전한 기본(`safeDefaults`, Noto 계열). OmD 규칙상 fontFamily 스택에는 브랜드 → 대체 → 일반 순으로만 넣고, safeDefaults 는 스택에 넣지 않아요. Fettle 도 이걸 그대로 따라요.

| 경우 | `--font-<role>` 에 넣는 것 | 안내문 |
|---|---|---|
| 브랜드 글꼴 `distribution: public` | 브랜드 → 대체 → 일반 | "공개 배포 글꼴이에요. 라이선스는 원 배포처 기준" |
| 브랜드 글꼴 `none-asserted`·`unresolved` (toss Product Sans 등) | 브랜드 이름은 스택 맨 앞에 두되(설치된 사람에게만 적용), 대체 → 일반 | "브랜드 글꼴은 재배포 권리가 없어요. 파일을 넣지 말고 대체 글꼴로 보여요" |
| 대체 글꼴 있음 | 위 스택의 중간 | "대체 글꼴(브랜드 글꼴 아님)" 라벨 그대로 |
| 대체 글꼴 없음 (619개 대부분) | `fonts.roles` 의 이름 → 일반 | safeDefaults 가 있으면 "없으면 Noto Sans KR 을 권해요"만, 스택엔 안 넣음 |
| `fonts.roles.sans: System` (karrot) | `system-ui, sans-serif` | 없음 |
| `fonts` 없음 (67개) | 변수 안 만듦 | "글꼴 정보가 없어요" |

- 글꼴 파일을 받거나 `@font-face` 를 쓰지 않아요. 이름만 적어요.
- font/family 규칙은 2차. 1차는 `--font-*` 변수만.

### 4.6 대비 (브랜드 자신이 미달일 때)

- Known Gaps 와 직접 계산으로 미달 짝을 찾아 import 안내문에 표로 보여요("브랜드 원래 값이에요. 그대로 쓰면 contrast/aa 오류가 나요").
- 기본 동작은 **그대로 오류로 둬요**(접근성 기준이 브랜드보다 앞). 허용하려면 사용자가 `ds-lint.config.json` 에 직접 예외를 적도록 안내만 해요. 자동으로 예외를 넣지 않아요. 열린 질문 Q3.

### 4.7 컴포넌트

- 1차는 읽지 않아요. 값이 자유 글이 많고(상태·그림자·테두리), 단계 밖 값이 많아요(136·216 파일).
- 2차 후보: 컴포넌트의 height·rounded·padding 숫자를 `spaceAllow` 같은 허용 목록에 넣기. 열린 질문 Q5.

### 4.8 받은 파일 다루기

- 사이트판 꼬리말(`---` + `Source: ... · Raw twin of ...` + 설치 권유 줄)은 **출처 줄은 남기고 설치 권유 줄만 지워요**. 열린 질문 Q4.
- 머리말이 없는 DESIGN.md(OmD Core v2, `<!-- design-md:section` 표식)는 Fettle 이 못 읽어요. import 는 v3 만 받고, Core v2 면 "이 형식은 아직 못 읽어요"로 멈춰요.

## 5. 사용 흐름 안

### A. 그대로 읽기 (지금 이미 됨)

1. 사용자가 OmD 에서 DESIGN.md 를 받아 루트에 둠.
2. Fettle 훅이 자동 탐색으로 읽음. 다른 토큰 CSS 가 없을 때만.

- 장점: 코드 변경 0.
- 한계: 자동 수정 없음, token/exists 꺼짐, CSS 가 하나라도 생기면 DESIGN.md 무시, 정확히 같은 색도 오류.
- 할 일: README 에 "OmD 에서 받은 DESIGN.md 도 읽어요" 한 줄 정도.

### B. `fettle import <id>` (권장)

```
fettle import toss [--dry-run] [--force] [--css src/styles/design-tokens.css] [--from 파일경로]
```

1. id 를 `^[a-z0-9-]+$` 로 확인하고 llms.txt 목록에 있는지 봄(없으면 비슷한 id 셋 제안).
2. `https://oh-my-design.kr/<id>/design.md` 를 받음. `--from` 이면 로컬 파일을 씀(오프라인·사내 파일용).
3. v3 머리말인지 확인. 아니면 멈춤.
4. 루트에 DESIGN.md 저장. 이미 있으면 멈추고 `--force` 일 때만 `DESIGN.md.bak` 을 남기고 덮어씀.
5. 생성 CSS 를 씀(기본 `src/styles/design-tokens.css`, 머리 주석에 "자동 생성, DESIGN.md 에서. 직접 고치지 말고 다시 import").
6. `ds-lint.config.json` 에 `tokensCss`, `typeScale`, `spaceStep` 을 씀(없으면 새로, 있으면 이 세 칸만 바꾸고 나머지는 보존).
7. 안내문 출력: 출처·상표 문구, 꺼진 규칙과 이유(omitted), 브랜드 대비 미달 짝, 글꼴 재배포 주의.
8. `--dry-run` 이면 1~3, 7 만 하고 쓸 파일 목록과 내용 요약을 보여 줌.

### C. 혼합 (B + 동기화)

- B 에 더해, DESIGN.md 를 고친 뒤 `fettle import --sync` 로 CSS·설정만 다시 만듦(네트워크 없음).
- 훅에서 DESIGN.md 가 생성 CSS 보다 새것이면 "다시 만들어요: fettle import --sync" 한 줄 경고.

**권장: B 를 1차로, C 의 `--sync` 를 같이.** 훅 경고는 2차. A 는 문서 한 줄로 이미 지원.

## 6. 라이선스·상표 주의

### 사실

- OmD 레포는 MIT, "Copyright (c) 2026 oh-my-design".
- 그런데 README 는 "Each DESIGN.md in the archive describes a company's design, which belongs to that company; it is reproduced here for educational reference." 라고 적어요. MIT 는 OmD 가 쓴 글·코드에 대한 것이고, 그 안의 브랜드 디자인 자체에 권리를 주지 않아요.
- 사이트 꼬리말: "디자인과 로고는 각 회사의 것이에요."
- 사이트 본문: "회사의 공식 파일은 아니고(각 파일의 Governance 섹션에도 적혀 있어요), 디자인은 각 회사의 것이에요. 확인하지 못한 값은 지어내지 않고 비워 둬요."
- 파일 제목은 `# Design System Inspiration of <Brand>` 꼴이에요.
- 브랜드 글꼴 다수가 `distribution: none-asserted`(재배포 권리 확인 안 됨).

### Fettle 이 할 것

1. import 안내문 첫 줄에 고정 문구:
   "이 파일은 oh-my-design 이 공개 화면과 문서로 다시 짠 참고 자료예요. 회사의 공식 파일이 아니고, 디자인과 로고는 각 회사의 것이에요. 공부·시안용으로 쓰고, 남의 브랜드로 보이는 제품을 공개하지 마세요."
2. 생성 CSS 머리 주석에 출처 URL, 받은 날짜, "MIT (oh-my-design), 디자인은 <name> 의 것" 을 남김.
3. DESIGN.md 의 출처 줄(`Source: ...`)을 지우지 않음.
4. 로고·이미지·글꼴 파일은 받지 않음. 이름과 수치만.
5. 브랜드 글꼴이 `public` 이 아니면 4.5 표의 경고를 띄움.
6. Fettle 자신의 문서·랜딩·데모에서 OmD 브랜드를 보일 때는 llms.txt 권고대로 verified_v2 만, 그리고 "Inspiration" 표현을 따름. Fettle 데모를 남의 브랜드로 꾸미지 않는 게 안전함(열린 질문 Q7).

## 7. 구현 크기 어림

| 조각 | 어림 | 비고 |
|---|---|---|
| `import` 명령(받기, id 확인, 저장, 덮어쓰기, dry-run, 안내문) | 200~250줄 + 테스트 | 첫 네트워크 코드. Node 내장 `fetch` 로 의존성 0 |
| 토큰 CSS·설정 생성기(4.1~4.5) | 120~180줄 + 테스트 | 이름 정규화·참조 보존·rem 변환 |
| 파서 손보기 | 20~40줄 | 177행 주석 자르기를 따옴표 밖에서만, 목록(`omitted`) 읽기 |
| `--sync` | 30~50줄 | 생성기 재사용 |
| 대비 미달 안내 | 30~50줄 | 기존 contrast 계산 재사용 |
| 시험 자료 | 견본 DESIGN.md 3~4개(toss, karrot, omitted 있는 것, Core v2) | 레포에 남의 브랜드 파일을 넣을지 Q7 |
| 2차: radius/scale 규칙 | 150~250줄 | 새 규칙, presets 반영 |
| 2차: font/family 규칙 | 150~250줄 | 새 규칙 |
| 문서(README, PROGRESS, SKILL) | 반나절 | ds-screen 스킬에 import 한 줄 |

1차(규칙 추가 없이 import + sync)는 대략 400~550줄과 테스트, 하루~이틀 분량이에요.

## 8. 수용 기준 (통과/실패)

1. `fettle import toss --dry-run` 은 파일을 하나도 만들지 않고, 쓸 파일 목록과 색 92·글자 단계 수·간격 단계를 출력한다.
2. 빈 폴더에서 `fettle import toss` 뒤 `fettle lint` 의 기준 줄이 생성 CSS 를 가리키고, "켜짐" 에 색·대비·터치·간격·글자가 다 있다.
3. 같은 폴더에서 `color: #8b95a1`(토큰과 같은 값)만 쓴 파일은 `var(--color-muted)` [자동 수정] 으로 나온다(가상 기준에선 자동 수정 0). 실측: 생성 CSS 견본에서 통과. 단 지금 문구는 같은 값에도 "토큰에 없는 색" 이라고 해서 고칠 거리(기존 흠).
4. `typography` 의 모든 fontSize 가 설정 `typeScale` 에 들어 있다(headline 같은 이름 포함).
5. `omitted` 에 spacing 이 있는 id 를 import 하면 `--space-*` 가 없고 space/scale 이 꺼지며, 안내문에 OmD 의 reason 이 나온다.
6. spacing 최대공약수가 1 인 id 는 `spaceStep` 을 쓰지 않는다.
7. DESIGN.md 가 이미 있으면 종료 코드 1 로 멈추고 아무 파일도 바꾸지 않는다. `--force` 면 `DESIGN.md.bak` 이 원본과 바이트가 같다.
8. 기존 `ds-lint.config.json` 의 다른 칸(presets, rules 등)이 import 뒤에도 그대로다.
9. 없는 id 는 네트워크 404 전에 llms.txt 대조로 멈추고 비슷한 id 를 제안한다(llms.txt 를 못 받으면 바로 받아 보고 404 면 멈춤).
10. 안내문 첫 줄에 6절 고정 문구가 있고, 브랜드 글꼴이 `public` 이 아니면 재배포 경고가 있다.
11. 생성 CSS 에 `@font-face`·`url(` 이 없다.
12. 네트워크가 없으면 10초 안에 "받지 못했어요, --from 으로 파일을 주세요" 로 끝난다.
13. 621개 전부에 대해 생성기가 예외 없이 돈다(supabase 처럼 색 1개는 "기준으로 쓰기엔 색이 적어요"로 멈춤).
14. 문서·출력에 em-dash 가 없다(레포 규칙).

## 9. 엣지 케이스

| 경우 | 처리 |
|---|---|
| 이미 토큰 CSS 가 있는 프로젝트 | 기본은 멈추고 "기존 기준 <파일> 이 있어요" 안내. `--css` 로 그 파일을 지정하면 덮어쓰지 않고 새 파일만 만들고 설정 `tokensCss` 배열에 둘 다 넣음(`tokensCss` 는 이미 `string[]`, `tools/ds-lint/types.ts:84`). 이름이 겹치면 기존 파일이 이기는지 Q2 |
| oh-my-design-cli 도 깔려 있음 | OmD 는 `.claude/hooks/` 에 PostToolUse 훅을 따로 걸어요. 둘 다 돌아서 메시지가 겹칠 수 있음. Fettle 은 점 폴더를 안 읽어 `.claude/data/references/` 사본은 기준이 안 됨. README 에 한 줄 |
| OmD 가 루트에 Core v2(머리말 없는) DESIGN.md 를 씀 | Fettle 은 기준 없음으로 봄. import 는 v3 만. 탐색 시 "머리말 없는 DESIGN.md 는 못 읽어요" 안내 추가 검토 |
| 다크 색이 이름에만 있음(147개) | 단일 테마로 다 넣음. 테마 나누기는 안 함 |
| 색 이름 정규화 충돌 | `-2` 붙이고 경고 |
| 따옴표 안 `#` (그림자 값) | 컴포넌트 칸이라 1차엔 영향 없음. 파서 고치면 해결 |
| 사이트 꼬리말 형식이 바뀜 | 꼬리말 지우기는 정확히 그 줄 모양일 때만. 아니면 손대지 않음 |
| toss 처럼 단계가 촘촘해 검사가 느슨함 | 그대로 둠(브랜드 값). 안내문에 "글자 단계 21개라 거의 다 통과해요" |
| 같은 id 를 다시 import | DESIGN.md 가 같으면 생성물만 다시 씀(멱등). 다르면 `--force` 필요 |
| Windows 줄바꿈·BOM | 파서 앞에서 정리 |
| OmD 서버가 HTML 오류 페이지를 200 으로 줌 | Content-Type 과 머리말 `name:` 확인으로 거름 |
| 사내·비공개 DESIGN.md | `--from` 으로 로컬 파일. 네트워크 안 씀 |

## 10. 열린 질문

- [x] Q1. 1차 범위를 "import + --sync" 로 자르고 radius/font 규칙은 2차로 미뤄도 되나요? (구현 크기가 거의 두 배 차이)
  - 결정: 예. import + --sync 만 1차로 구현. radius/font 규칙은 2차.
- [x] Q2. 기존 토큰 CSS 가 있는 프로젝트에서는 import 를 막을까요, 두 파일을 함께 기준으로 둘까요? (`tokensCss` 는 이미 여러 파일을 받아요. 정할 건 같은 이름 변수가 겹칠 때 어느 쪽이 이기는지)
  - 결정: 멈춤이 기본. `--css <새 경로>` 로 함께 쓰면 새 파일은 맨 앞에 두고 기존 파일이 이김. 겹치는 이름은 생성 CSS 에서 빼고 경고.
- [x] Q3. 브랜드 자신의 대비 미달(toss 3.71:1 등)은 오류로 둘까요, import 때 예외를 자동으로 넣을까요? (지금 안은 오류 유지 + 안내)
  - 결정: 오류로 두고 안내(문구에 「브랜드 원래 값」, `// ds-allow contrast/aa: 사유` 안내). 예외를 자동으로 넣지 않음.
- [x] Q4. 사이트판 꼬리말은 다 남길까요, 설치 권유 줄만 지울까요, GitHub 원본을 받을까요? (GitHub 원본은 꼬리말이 없지만 raw.githubusercontent 주소가 필요)
  - 결정: 설치 권유 줄만 지움(꼬리말이 정확히 그 모양일 때만). 출처 줄은 남김.
- [x] Q5. 컴포넌트 값(높이 56, 반경 7px, padding `3px 11px`)을 허용 목록에 넣을까요? (넣으면 오탐이 줄지만 검사가 느슨해짐)
  - 결정: 2차. 컴포넌트 절은 읽지 않음.
- [x] Q6. 생성 CSS 기본 위치와 이름(`src/styles/design-tokens.css`)이 괜찮나요? Tailwind v4 프로젝트면 `@theme` 로 써야 하나요?
  - 결정: 기본 `src/styles/design-tokens.css`, `--css` 로 바꿈. `@theme` 는 하지 않음.
- [x] Q7. 테스트 견본으로 남의 브랜드 DESIGN.md 를 공개 레포에 넣어도 될까요, 지어낸 브랜드 견본으로 바꿀까요?
  - 결정: 지어낸 브랜드 견본만 사용. 시험에서 실제 파일을 네트워크로 받지 않음(`--from`, 가짜 fetch).
- [x] Q8. llms.txt 에 파일별 등급이 없어서 verified_v2 만 받게 막을 수 없어요. 등급 확인 없이 받아도 될까요, OmD 쪽에 등급 노출을 요청할까요?
  - 결정: 등급 확인 없이 받음.
- [x] Q9. Fettle 랜딩 데모에서 OmD 연결을 보여 줄 때 실제 브랜드(toss 등)를 써도 될까요?
  - 결정: 랜딩 담당 몫으로 남김(이 구현과 무관).
