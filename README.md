<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/fettle-lockup-cream.svg">
    <img src="brand/fettle-lockup-ink.svg" alt="fettle" height="64">
  </picture>
</p>

# Fettle: 도예에서 틀로 뜬 기물의 군살을 깎아 다듬는 일. AI 가 짠 화면에서는 토큰 밖 값을 다듬습니다.

Claude 가 `#999`, `13px` 를 쓰면 저장 직후 그 프로젝트의 토큰 기준으로 돌려받아 스스로 고칩니다.

## 한 줄 설치

Claude Code 2.1.275 이상에서 한 줄입니다. Node 18 이상이 필요하고, 프로젝트에 설치할 것은 없습니다.

```bash
claude plugin install fettle --marketplace brainchildStudio/fettle
```

이전 버전은 두 줄입니다: `claude plugin marketplace add brainchildStudio/fettle` 다음 `claude plugin install fettle@fettle`.

## 15초 흐름

1. Claude 가 화면 파일을 저장합니다. 안에 `color: "#999"`, `fontSize: "13px"` 가 들어 있습니다.
2. 플러그인 훅이 저장 직후 그 파일만 검사합니다. 기준은 프로젝트에서 스스로 찾은 토큰 파일입니다.
3. 위반이 있으면 종료 코드 2 로 Claude 에게 돌려줍니다. 아래는 실제 출력입니다.

```text
fettle: src/Probe.tsx 에 규칙 위반 3건이 있어요 (자동 수정 2건).
기준: src/tokens.css (:root 변수, 색 40개, 어두운 테마 있음)
- src/Probe.tsx:1 color/token-only 토큰에 없는 색 #999 를 직접 썼어요 -> var(--neutral-500)(#999999)로 바꿔요. 눈으로는 거의 같아요. [자동 수정]
- src/Probe.tsx:1 type/scale 글자 크기 13px 는 타입 단계(12, 14, 16, 18, 22, 28, 36, 48)에 없어요 -> 14px(var(--text-sm)) 로 바꿔요 [자동 수정]
- src/Probe.tsx:1 contrast/aa ...
```

4. Claude 가 안내대로 고치고 다시 저장하면 훅은 아무 말 없이 끝납니다.

기준이 되는 토큰은 프로젝트마다 다릅니다. CSS 의 `:root` 변수, Tailwind v4 `@theme`, Tailwind v3 `tailwind.config` 의 `theme.colors`, `DESIGN.md` 머리말 순으로 찾고, 토큰 CSS 가 둘이면 파일에서 가까운 쪽을 씁니다. 못 찾으면 색 검사는 꺼지고 안내만 한 번 나옵니다.

## 명령

플러그인이 켜져 있으면 Claude 의 Bash 에서 `fettle` 을 바로 쓸 수 있습니다. 터미널에서는 설치 없이 `npx @brainchildstudio/fettle <명령>` 으로 같은 일을 합니다. 계속 쓸 거면 `npm i -g @brainchildstudio/fettle` 로 깔고 `fettle <명령>` 으로 부릅니다.

| 명령 | 하는 일 |
|---|---|
| `fettle init [폴더] [--dry-run]` | 토큰을 찾아 `ds-lint.config.json`, `DESIGN.md`, `llms.txt` 를 만듭니다. 이미 있는 파일은 덮어쓰지 않고 건너뜁니다. |
| `fettle import <id> [--dry-run] [--force] [--css 경로] [--from 파일]` | oh-my-design 의 DESIGN.md 를 받아 토큰 CSS 와 설정을 만듭니다. 아래 「DESIGN.md 받아 지키기」를 봅니다. |
| `fettle import --sync` | 루트 DESIGN.md 에서 토큰 CSS 와 설정만 다시 만듭니다. 네트워크를 쓰지 않습니다. |
| `fettle lint [경로] [--fix] [--json]` | 규칙 검사와 자동 수정 |
| `fettle check [--base 기준]` | 바뀐 파일만 검사해 요약을 만듭니다(PR 용) |
| `fettle init --app` | 새 앱 뼈대. 아직 구현하지 않았고 안내만 나옵니다. |

설정 파일 없이 `fettle lint` 를 돌리면 `src`, `app`, `pages`, `components`, `lib`, `index.html` 의 `.ts` `.tsx` `.jsx` `.css` `.html` 을 검사합니다. `.vue` `.svelte` `.astro` 는 아직 읽지 못해 검사하지 않았다고 알립니다. 검사한 파일이 0개면 통과로 치지 않고 종료 코드 2 로 끝납니다.

## DESIGN.md 받아 지키기

[oh-my-design](https://oh-my-design.kr)(MIT)에 있는 브랜드 DESIGN.md 를 받아 그 값을 기준으로 삼을 수 있습니다.

```sh
fettle import toss --dry-run   # 무엇을 만들지만 보여 줍니다. 파일은 쓰지 않습니다
fettle import toss             # DESIGN.md, 토큰 CSS, 설정을 만듭니다
fettle import --sync           # DESIGN.md 를 고친 뒤 CSS 와 설정만 다시 만듭니다
```

- DESIGN.md 가 원본이고 `src/styles/design-tokens.css` 는 생성물입니다. 위치는 `--css` 로 바꿉니다.
- 색, 글자 크기, 간격, 반경, 글꼴 이름이 `--color-*`, `--text-*`, `--space-*`, `--radius-*`, `--font-*` 로 나오고, 글자 단계와 간격 단위는 `ds-lint.config.json` 의 `typeScale`, `spaceStep` 에 적힙니다. 간격 칸이 비었거나 단위를 정할 수 없으면 `space/scale` 을 끕니다.
- 이미 있는 것은 덮어쓰지 않습니다. DESIGN.md 나 토큰 CSS 가 있으면 멈추고, `--force` 를 더하면 원본을 `DESIGN.md.bak` 으로 남깁니다. 기존 토큰 CSS 와 함께 쓰려면 `--css` 로 새 파일을 정하며, 같은 이름은 기존 값이 이깁니다.
- 브랜드 원래 값이 글자 대비 4.5:1 에 못 미치면 `contrast/aa` 오류로 남기고 안내합니다. 예외를 자동으로 넣지 않습니다.
- 디자인과 로고는 각 회사의 것이고 공식 파일이 아닙니다. 공부와 시안용으로 쓰고, 글꼴 파일은 받지 않습니다(재배포 권리를 모르면 이름만 적고 경고합니다).
- 네트워크가 막히면 10초 뒤 멈추고 안내합니다. 파일을 직접 받아 `--from 경로` 로 넘깁니다.

## PR 검사

바뀐 파일만 검사하고 새 위반이 늘었는지 PR 댓글 하나로 알려 줍니다.

```yaml
# .github/workflows/fettle.yml
on: pull_request
permissions: { contents: read, pull-requests: write }
jobs:
  fettle:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with: { fetch-depth: 0 }
      - uses: brainchildStudio/fettle/action@main
```

입력은 `base`, `comment`, `fail-on-new`, `working-directory` 입니다. 소스는 `action/action.yml` 입니다.

## 이름 바꾸기

이름, 명령, 플러그인 id, npm 이름은 `brand.json` 한 곳에서만 정합니다. 고친 뒤 `pnpm plugin:build` 를 돌리면 플러그인 매니페스트, 마켓플레이스, 훅, `bin`, 스킬, npm 매니페스트가 다시 만들어집니다. 소스는 `packages/cli/src`, 번들은 `plugin/dist/cli.mjs`(커밋됨)입니다.

## 이 레포: Fettle

디자인 규칙을 사람이 아니라 시스템이 지키게 하고, AI 도 그 규칙 안에서 화면을 만들게 하는 작업대입니다.
토큰 다이얼을 돌리면 위젯과 컴포넌트가 함께 바뀌고, 코드가 규칙을 어기면 검사기가 이유와 고치는 방법을 알려 줍니다.

- 살아 있는 토큰: 브랜드 색, 중성색 온도, 글꼴 쌍, 라운드, 밀도, 모션, 라이트·다크를 다이얼로 조절합니다. 대비는 자동으로 보정됩니다.
- 쇼케이스: 위젯 39개와 컴포넌트 데모 75개를 분야별로 보여 줍니다.
- 규칙 검사기(`tools/ds-lint`): 토큰만 쓰기, 대비, 터치 영역, 타입·간격 단계, 문구 규칙을 검사하고 자동 수정을 제안합니다. 브라우저에서도 같은 코어가 돕니다.
- AI 연결(`tools/ds-mcp`): AI 가 같은 규칙을 읽고 화면을 만들도록 규칙 묶음과 MCP 서버를 제공합니다.
- 내보내기: `tokens.css`, `tokens.json`(DTCG), `DESIGN.md`, 위젯별 설치 명령(shadcn 레지스트리).
- 클레이 아이콘(`tools/clay`): 정의 JSON 에서 Blender 로 클레이 결 아이콘을 만듭니다.

### 실행

```bash
pnpm install
pnpm dev      # 개발 서버
pnpm test     # 테스트
pnpm build    # 타입 검사와 빌드
```

규칙 검사는 `pnpm ds-lint <파일 또는 폴더>` 로 돌립니다.

### MCP 한 줄 설치

어느 프로젝트에서든 한 줄이면 AI 가 Fettle 의 규칙, 컴포넌트, 토큰을 읽고 코드를 검사할 수 있습니다. Node 20 이상이 필요합니다.

```bash
claude mcp add fettle -- npx -y @brainchildstudio/fettle-mcp
```

Codex 는 `codex mcp add fettle -- npx -y @brainchildstudio/fettle-mcp` 로 붙입니다. 패키지 소스는 `packages/fettle-mcp` 이고, `pnpm mcp:pack` 으로 만듭니다.

### 문서

- `PLAN.md`: 계획
- `PROGRESS.md`: 지금 상태와 확인 명령
- `docs/widget-brief.md`: 위젯 만들기 지침

### 로고

`brand/` 에 로고 원본 SVG 가 있습니다. 라이선스는 레포와 같은 MIT 를 따릅니다.
