/** 설치 단계 글. 「Fettle 받기」 장(src/showcase/docs/content.tsx)과 같은 내용이에요. 문구는 `백틱` 으로 감싸면 코드 글자로 그려요 */

export type InstallStep = {
  id: string;
  title: string;
  /** 왼쪽 목록의 짧은 설명 */
  short: string;
  optional?: boolean;
  /** 가운데에 크게 보여 줄 설명 */
  body: string[];
  /** 복사할 명령. 없으면 명령 블록 없음 */
  code?: { file: string; text: string }[];
  /** 단계 끝의 덧붙임 */
  note?: string;
};

export const DOCS_URL = "https://www.brainchild.studio/docs/works/fettle-install";
/** 설치 명령. 설치 화면, 머리 버튼, 문서 장이 같은 값을 써요 */
export const PLUGIN_CMD = "claude plugin install fettle --marketplace brainchildStudio/fettle";
export const MCP_CMD = "claude mcp add fettle -- npx -y @brainchildstudio/fettle-mcp";
export const INIT_CMD = "npx @brainchildstudio/fettle init";
export const LINT_CMD = "npx @brainchildstudio/fettle lint\nnpx @brainchildstudio/fettle lint --fix";

export const STEPS: InstallStep[] = [
  {
    id: "plugin",
    title: "플러그인 설치",
    short: "Claude Code 에서 한 줄",
    body: [
      "Claude Code 에 더하는 플러그인이에요. 파일을 저장하면 그 프로젝트의 토큰 기준으로 검사하고, 위반을 Claude 에게 돌려 줘요.",
      "Claude Code 2.1.275 이상과 Node 18 이상이 필요해요. 내 저장소의 파일은 바뀌지 않아요.",
      "Claude Code 를 쓰지 않으면 이 단계는 건너뛰고 다음 단계의 `npx` 명령을 써요.",
      "플러그인 없이 AI에게 Fettle 의 규칙만 읽히려면 MCP 한 줄을 써요. Node 20 이상이 필요해요.",
    ],
    code: [
      { file: "터미널", text: PLUGIN_CMD },
      { file: "MCP (선택)", text: MCP_CMD },
    ],
    note: "이전 버전의 Claude Code 는 `claude plugin marketplace add brainchildStudio/fettle` 다음에 `claude plugin install fettle@fettle` 을 돌려요.",
  },
  {
    id: "init",
    title: "설정 파일",
    short: "없는 파일만 만들기",
    body: [
      "프로젝트 루트에서 돌려요. 토큰 파일을 찾아 `ds-lint.config.json` 을 만들고, 토큰을 찾으면 `DESIGN.md` 와 `llms.txt` 도 만들어요.",
      "이미 있는 파일은 덮어쓰지 않고 건너뛰어요. `--dry-run` 을 붙이면 무엇을 만들지만 보여 줘요.",
    ],
    code: [{ file: "터미널", text: INIT_CMD }],
  },
  {
    id: "check",
    title: "첫 검사",
    short: "검사와 자동 고침",
    body: [
      "지금 코드에 위반이 얼마나 있는지 봐요. 자동으로 고칠 수 있는 것은 `--fix` 로 고쳐요.",
      "검사한 파일이 0개면 아직 검사한 것이 아니에요. `lint app` 처럼 검사할 폴더를 붙여요.",
    ],
    code: [{ file: "터미널", text: LINT_CMD }],
  },
  {
    id: "figma",
    title: "Figma 연결",
    short: "선택, 토큰 왕복",
    optional: true,
    body: [
      "다이얼에서 만든 토큰을 Figma 변수로 넣고, 디자이너가 Figma에서 바꾼 값을 다시 가져와요. 코드와 Figma가 같은 값을 쓰게 돼요.",
      "Figma 쪽 작업은 Figma MCP가 연결된 AI가 해요. 지금 다이얼 주소를 넘기면 넣기 스크립트가 만들어지고, AI가 이 스크립트를 `use_figma` 로 돌려요. 같은 이름의 변수는 새로 만들지 않고 고쳐 써요.",
    ],
    code: [
      { file: "Figma에 넣기", text: 'pnpm figma push "?preset=blue"\n# build/figma/push.js 를 use_figma 로 실행' },
      { file: "Figma에서 가져오기", text: 'pnpm figma pull\n# build/figma/pull.js 를 use_figma 로 실행하고 결과를 pulled.json 으로 저장\npnpm figma read pulled.json "?preset=blue"' },
    ],
    note: "이 명령은 Fettle 저장소 안에서 돌려요. 플러그인과 npm 패키지에는 들어 있지 않아요.",
  },
];

/** 플러그인과 init 이 더하는 것. 플러그인 폴더(plugin/)와 packages/cli/src/init.ts 의 실제 목록이에요 */
export const ADDED: { id: "plugin" | "init"; items: { name: string; role: string; roleEn: string }[] }[] = [
  {
    id: "plugin",
    items: [
      { name: "hooks/hooks.json", role: "파일을 저장할 때마다 그 파일만 검사해 위반을 Claude 에게 돌려 줘요", roleEn: "Checks only the saved file each time and sends violations back to Claude" },
      { name: "skills/ds-screen", role: "화면을 만들기 전에 토큰과 규칙 문서를 읽고, 만든 뒤 검사까지 해요", roleEn: "Reads tokens and rule docs before building a screen, then checks it" },
      { name: "bin/fettle", role: "Claude 의 Bash 에서 바로 쓰는 검사 명령이에요", roleEn: "The check command, ready to use in Claude's Bash" },
    ],
  },
  {
    id: "init",
    items: [
      { name: "ds-lint.config.json", role: "검사 범위와 기준 설정이에요", roleEn: "Check scope and standards settings" },
      { name: "DESIGN.md", role: "찾은 토큰 값과 규칙을 적은 문서예요. 토큰을 찾았을 때만 만들어요", roleEn: "Found token values and the rules. Created only when tokens are found" },
      { name: "llms.txt", role: "AI가 읽는 규칙 요약이에요. 토큰을 찾았을 때만 만들어요", roleEn: "A rule summary for AI. Created only when tokens are found" },
    ],
  },
];

/** 영문판. 단계 id 로 짝지어요 */
const STEPS_EN: Record<string, Pick<InstallStep, "title" | "short" | "body" | "note"> & { files?: string[] }> = {
  plugin: {
    title: "Install the plugin",
    short: "One line in Claude Code",
    body: [
      "A plugin for Claude Code. When a file is saved it is checked against that project's tokens, and violations go back to Claude.",
      "Needs Claude Code 2.1.275 or later and Node 18 or later. No file in your repo changes.",
      "If you do not use Claude Code, skip this step and use the `npx` commands in the next steps.",
      "To let AI read only Fettle's rules without the plugin, use the MCP line. Node 20 or later is required.",
    ],
    note: "On older Claude Code, run `claude plugin marketplace add brainchildStudio/fettle`, then `claude plugin install fettle@fettle`.",
    files: ["Terminal", "MCP (optional)"],
  },
  init: {
    title: "Config files",
    short: "Creates only missing files",
    body: [
      "Run it at the project root. It finds your token file and creates `ds-lint.config.json`, plus `DESIGN.md` and `llms.txt` when tokens are found.",
      "Existing files are skipped, never overwritten. Add `--dry-run` to only see what would be created.",
    ],
    files: ["Terminal"],
  },
  check: {
    title: "First check",
    short: "Check and auto-fix",
    body: [
      "See how many violations the current code has. Fix what can be fixed automatically with `--fix`.",
      "If 0 files were checked, nothing has been checked yet. Add the folder to check, as in `lint app`.",
    ],
    files: ["Terminal"],
  },
  figma: {
    title: "Figma link",
    short: "Optional, token round trip",
    body: [
      "Push the tokens you built with the dials to Figma variables, and bring back values a designer changed in Figma. Code and Figma then use the same values.",
      "The Figma side is done by an AI with Figma MCP connected. Hand it the current dial address and a push script is made, and the AI runs it with `use_figma`. Variables with the same name are updated, not duplicated.",
    ],
    files: ["Push to Figma", "Pull from Figma"],
    note: "Run these commands inside the Fettle repo. The plugin and the npm package do not include them.",
  },
};
/** 코드 블록 안 주석의 영문판 */
const CODE_EN: Record<string, string> = {
  '# build/figma/push.js 를 use_figma 로 실행': "# run build/figma/push.js with use_figma",
  '# build/figma/pull.js 를 use_figma 로 실행하고 결과를 pulled.json 으로 저장': "# run build/figma/pull.js with use_figma and save the result as pulled.json",
};
/** 언어에 맞는 단계. 영문이 없는 칸은 한국어 그대로예요 */
export function stepOf(s: InstallStep, lang: "ko" | "en"): InstallStep {
  const e = lang === "en" ? STEPS_EN[s.id] : undefined;
  if (!e) return s;
  return {
    ...s,
    title: e.title,
    short: e.short,
    body: e.body,
    note: e.note,
    code: s.code?.map((c, i) => ({ file: e.files?.[i] ?? c.file, text: c.text.split("\n").map((l) => CODE_EN[l] ?? l).join("\n") })),
  };
}
