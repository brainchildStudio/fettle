# Fettle 스타터

Claude Code 가 디자인 규칙을 읽고 지키게 하고, 편집 직후 검사기가 위반을 돌려 주게 하는 묶음이에요.
React 프로젝트(Node 18 이상)에 풀면 바로 써요. Jiyu 가 만들었어요.

## 한 줄로 붙이기 (MCP)

zip 을 풀지 않고도 AI 가 규칙, 컴포넌트, 토큰을 읽고 코드를 검사하게 할 수 있어요. Node 20 이상이 필요해요.

```bash
claude mcp add fettle -- npx -y @brainchildstudio/fettle-mcp
```

아래 3단계는 규칙 문서와 편집 직후 검사 훅까지 프로젝트에 넣는 방법이에요.

## 3단계 설치

**1. 풀기.** 프로젝트 루트에서 실행해요.

```bash
unzip fettle-starter.zip
cp -R fettle-starter/. . && rm -r fettle-starter
```

이미 `.claude/` 가 있으면 파일이 섞여 들어가요. 같은 이름의 파일만 덮어써요.

**2. 설정 합치기.**

- `.claude/settings.snippet.json` 의 `hooks` 와 `permissions` 를 프로젝트의 `.claude/settings.json` 에 합쳐요. 파일이 없으면 `settings.snippet.json` 을 `settings.json` 으로 이름만 바꿔도 돼요.
- `CLAUDE.md.snippet` 을 프로젝트 `CLAUDE.md` 맨 아래에 붙여요.
- 쓰고 난 `settings.snippet.json` 과 `CLAUDE.md.snippet` 은 지워도 돼요.

**3. 첫 검사.**

```bash
node .fettle/ds-lint.mjs src
```

위반이 나오면 Fettle 가 잘 붙은 거예요. 자동으로 고칠 수 있는 것은 `--fix` 로 고쳐요.

```bash
node .fettle/ds-lint.mjs --fix src
```

## 들어 있는 것

| 파일 | 하는 일 |
|---|---|
| `DESIGN.md` | 토큰 값과 규칙 전문(이유, 좋은 예, 나쁜 예). Claude 가 화면을 만들기 전에 읽어요. |
| `llms.txt` | 규칙을 한 줄씩 줄인 요약과 작업 순서예요. |
| `.claude/skills/ds-screen/SKILL.md` | 화면을 만들 때 규칙을 먼저 읽고, 만든 뒤 검사까지 하게 하는 스킬이에요. |
| `.claude/hooks/ds-lint-feedback.mjs` | 파일을 고칠 때마다 그 파일만 검사하고 위반을 Claude 에게 돌려 줘요. 막지는 않고, Claude 가 스스로 고쳐요. |
| `.fettle/ds-lint.mjs` | 검사기 본체예요. 설치할 것 없이 Node 만 있으면 돌아요. |
| `.fettle/ds-lint.config.json` | 검사 범위와 기준 설정이에요. |
| `.fettle/tokens.css` | 기본 토큰이에요. 허용 색을 정하는 기준이 돼요. |

검사하는 규칙은 열두 가지예요. 색은 토큰으로만, 없는 토큰 이름 금지, 글자 크기와 간격은 정해진 단계로, 누르는 곳은 44px 이상, 글자 대비 4.5:1 이상, 바뀌는 숫자는 고정폭, 버튼 문구는 명사형, 설명은 해요체(합쇼체 앱은 합쇼체), 긴 줄표 금지, 아이콘 버튼에 `aria-label` 이에요. 전문은 `DESIGN.md` 에 있어요.

## 허용 색, 간격, 글자 단계는 어디서 오나요

- **색**: `.fettle/ds-lint.config.json` 의 `tokensCss` 가 가리키는 CSS 파일의 `:root` 에서 읽어요. 이 안에 있는 색 토큰만 허용 색이에요. 코드에 `#3366ff` 를 적으면 가장 가까운 토큰으로 고쳐 줘요.
- **간격**: 4px 단위예요. `spaceStep` 으로 바꿔요(예: 8). `spaceAllow` 에 1px 같은 예외 값을 적어요.
- **글자 단계**: 기본은 12, 14, 16, 18, 22, 28, 36 이에요. `typeScale` 에 자기 단계를 적고, `typeTokens` 에 단계별 변수 이름을 적어요(예: `{ "14": "--fs-14" }`).
- 그 밖에 `minTextPx`(이 크기 미만은 늘 위반), `touchMinPx`(누르는 곳 최소 높이), `copyTone`(`haeyo` 또는 `hapsyo`), `rules`(규칙 끄기, 세기 바꾸기)를 설정할 수 있어요.

## 토큰 이름을 자기 것으로 바꾸기

1. 자기 토큰 CSS 가 `:root { --brand: #3366ff; ... }` 모양이면 `.fettle/ds-lint.config.json` 의 `tokensCss` 를 그 파일로 바꿔요. 여러 파일도 돼요.
2. 색 이름의 역할을 알려 줘요. 글자색, 바탕색, 선색 토큰을 이름 규칙으로 나눠요.

```json
{
  "tokensCss": ["src/styles/tokens.css"],
  "colorRoles": { "text": "^--ink", "bg": "^--bg|^--surface", "line": "^--line" },
  "channelSuffix": "-rgb"
}
```

   - `colorRoles` 는 이름이 맞는 토큰을 각 자리에 쓸 후보로 삼아요. 안 적으면 모든 색 토큰을 후보로 봐요.
   - `channelSuffix` 는 `--brand-rgb: 51 102 255` 같은 채널 토큰이 있을 때 알파 색(`rgba(...)`)을 `rgb(var(--brand-rgb) / .5)` 로 고쳐 줘요. 없으면 알파 색은 고치지 않고 알려만 줘요.
3. `DESIGN.md` 와 `llms.txt`, `SKILL.md` 안의 토큰 이름(`--surface-*`, `--text-*`, `--accent-*`)도 자기 이름으로 바꿔요. Claude 는 이 문서를 보고 토큰을 고르므로, 문서와 설정이 같은 이름을 가리켜야 해요.
4. 기본 `.fettle/tokens.css` 를 그대로 쓰려면 프로젝트의 CSS 진입점에서 불러와요(`@import "../.fettle/tokens.css";`).

## 자주 쓰는 명령

```bash
node .fettle/ds-lint.mjs src                 # 폴더 검사
node .fettle/ds-lint.mjs src/App.tsx --fix   # 파일 하나 자동 수정
node .fettle/ds-lint.mjs src --json          # 기계가 읽는 결과
```

위반이 있으면 종료 코드 1 로 끝나서 CI 에도 쓸 수 있어요.
예외가 꼭 필요하면 바로 앞 줄에 `// ds-allow <규칙 번호>: 사유` 를 적어요(장식 그라데이션은 `// ds-decor: 사유`).
