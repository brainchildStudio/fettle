# M5 AI 인프라 층

혼자 쓰던 Fettle 를 디자인 챕터 전체가 쓰는 층으로 넓혔어요. 규칙은 여전히 `rules/rules.ts` 한 곳이고, 그 위에 읽는 층(MCP)과 팀 층(PR 검사)을 얹었어요.

```
규칙 원천 -> llms.txt · MCP -> 스킬 · 훅 (개인 편집) -> PR 검사 · 시각 회귀 (팀) -> 점수 추이
```

## 디자인 시스템 MCP 서버 (`tools/ds-mcp/`)

stdio 로 도는 읽기 전용 서버예요. SDK 는 `@modelcontextprotocol/server`, `@modelcontextprotocol/client` 2.4(v1 의 `@modelcontextprotocol/sdk` 를 대체하는 현재 안정판)를 써요. 이 레포 `.mcp.json` 에만 `ds` 로 등록돼 있어요.

| 도구 | 하는 일 |
|---|---|
| `list_rules`, `get_rule(id)` | 규칙 한 줄씩, 전문(이유, 좋은 예, 나쁜 예, 예외) |
| `get_tokens(dials?, prefix?)` | 다이얼 값으로 토큰 엔진을 돌려 CSS 변수와 대비 보정 기록을 돌려줘요 |
| `list_components`, `get_component(name)` | props, 기본값, 쓰는 토큰, 사용 예. `src/ui` 소스에서 뽑아요 |
| `lint_code(code, filename)` | ds-lint 를 코드 문자열에 돌려 위반과 점수 |
| `suggest_fix(code, filename)` | `--fix` 결과를 diff 로. 파일은 쓰지 않아요 |

리소스는 `ds://llms.txt`, `ds://DESIGN.md` 예요. 처음 붙일 때 Claude Code 가 서버 승인을 물어요.

시험은 서버를 자식 프로세스로 띄워 SDK 클라이언트로 도구를 실제로 부르는 왕복 시험이에요(`tools/ds-mcp/ds-mcp.test.ts`).

## PR 검사 (`.github/workflows/design-check.yml`, `tools/design-check/`)

- 바뀐 파일에 ds-lint 를 돌려 기준(PR 이 갈라진 지점)과 견줘요. 규칙별 표와 점수(100 에서 오류 5점, 경고 2점씩 감점)를 PR 댓글 하나로 남기고, 다시 푸시하면 그 댓글을 고쳐요. 위반이 새로 늘면 검사가 실패해요. 줄만 밀린 위반은 새것으로 세지 않아요.
- 시각 회귀는 위젯, 컴포넌트, Fettle 탭을 라이트, 다크 x 1440, 390 으로 12장 찍어 기준 이미지와 픽셀로 견줘요(0.1% 까지는 같다고 봐요). 달라지면 빨갛게 칠한 diff 이미지가 아티팩트로 남아요.
- 기준 이미지는 운영체제마다 글자 모양이 달라서 `tests/visual/baseline/<운영체제>/` 에 따로 둬요. CI 는 linux, 로컬은 darwin 이에요. 기준을 새로 만들 때는 `pnpm design-check --update-baseline`(로컬) 이나 CI 아티팩트의 `shots` 를 넣어요.
- Actions 분을 아끼려고 pnpm 저장소와 브라우저를 캐시하고, 같은 PR 의 이전 실행은 멈춰요.

로컬에서는 같은 일을 `pnpm design-check` 로 해요(`--base <기준>`, `--no-visual`, `--no-build`, `--update-baseline`).

## 다시 만들기

```bash
pnpm infra:snapshot   # Fettle 탭 「팀 인프라」 데이터(MCP 도구 목록과 호출 예, 댓글 미리보기, 점수 추이)
pnpm design-check     # PR 검사를 로컬에서
```
