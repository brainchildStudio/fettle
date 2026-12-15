# Fettle

한국어 존댓말, em-dash 금지. 아래는 이 레포의 약속이다.

- 이어받을 때는 `PROGRESS.md` 를 먼저 읽는다. 일을 끝내면 그 파일을 갱신한다.
- 화면은 `@/ui` 컴포넌트와 토큰으로만 만든다. 화면을 만들기 전에 `ds-screen` 스킬을 먼저 연다.
- 규칙 원천은 `rules/rules.ts` 하나다. 규칙을 바꾸면 `pnpm rules:build` 로 `llms.txt`, `DESIGN.md` 를 다시 만든다.
- 코드를 고친 뒤 `pnpm ds-lint <파일>` 로 확인한다. `.claude` 훅이 편집 직후에 같은 검사를 하고 위반을 돌려 준다. 막지는 않는다.
- `.mcp.json` 의 `ds` 서버(`tools/ds-mcp/`)가 붙어 있으면 규칙, 컴포넌트, 토큰은 파일을 읽기 전에 도구로 묻는다(`ds-screen` 스킬 참고). PR 에서는 `design-check` 액션이 같은 검사를 한다. 로컬에서는 `pnpm design-check`.
- `fixtures/` 는 규칙을 일부러 어긴 시연 파일이다. 고치지 않고, 훅도 건너뛴다(`transfer-confirm.after` 는 `pnpm exec node scripts/make-fixtures.ts` 로 다시 만든다).
- 화면 문구는 `docs/korean-style.md` 가 우선이다. 버튼과 라벨은 명사형, 설명은 해요체.
- 소리가 나는 확인은 하지 않는다. 화면 확인은 헤드리스로만(`node scripts/shots.mjs`, `node scripts/touch-audit.mjs`).
- 커밋은 내 파일만 add 한다. `.omc/` 는 올리지 않는다.
