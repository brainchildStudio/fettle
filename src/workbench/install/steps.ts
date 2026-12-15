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

export const STARTER_ZIP = "/fettle-starter.zip";
export const DOCS_URL = "https://brainchild-studio.vercel.app/docs/works/harness-install";

export const STEPS: InstallStep[] = [
  {
    id: "get",
    title: "받기",
    short: "스타터 압축 파일",
    body: [
      "이 사이트의 규칙과 검사기를 내 React 프로젝트로 옮겨 오는 압축 파일이에요.",
      "규칙 문서, AI가 읽는 안내, 고친 직후 검사하는 훅, 따로 설치할 것 없는 검사기가 들어 있어요.",
      "위쪽의 「스타터 받기」를 누르면 fettle-starter.zip 이 내려와요. Node 18 이상이 필요해요.",
      "압축 파일 없이 AI에게 규칙만 읽히고 싶다면 MCP 한 줄로 붙여요. Node 20 이상이 필요해요.",
    ],
    code: [{ file: "터미널", text: "claude mcp add fettle -- npx -y @brainchildstudio/fettle-mcp" }],
  },
  {
    id: "unpack",
    title: "풀기",
    short: "프로젝트 루트에서",
    body: ["프로젝트 루트에서 풀어요.", "같은 이름의 파일만 덮어써요. 이미 `.claude/` 가 있으면 파일이 섞여 들어가요."],
    code: [{ file: "터미널", text: "unzip fettle-starter.zip\ncp -R fettle-starter/. . && rm -r fettle-starter" }],
  },
  {
    id: "merge",
    title: "설정 합치기",
    short: "훅과 안내 연결",
    body: [
      "AI가 규칙을 읽고 검사를 돌리도록 연결하는 단계예요.",
      "`.claude/settings.snippet.json` 의 훅을 `.claude/settings.json` 에 합쳐요. 파일이 없으면 이름만 `settings.json` 으로 바꿔도 돼요.",
      "`CLAUDE.md.snippet` 을 `CLAUDE.md` 맨 아래에 붙여요.",
      "쓰고 난 snippet 두 파일은 지워도 돼요.",
    ],
  },
  {
    id: "check",
    title: "첫 검사",
    short: "위반이 나오면 성공",
    body: ["위반이 나오면 잘 붙은 거예요.", "자동으로 고칠 수 있는 것은 `--fix` 로 고쳐요."],
    code: [{ file: "터미널", text: "node .fettle/ds-lint.mjs src\nnode .fettle/ds-lint.mjs --fix src" }],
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
    note: "이 명령은 Fettle 저장소 안에서 돌려요. 스타터에는 들어 있지 않아요.",
  },
];

/** 스타터 zip 안 파일과 하는 일. zip 을 풀어 읽은 실제 목록이에요(크기는 byte) */
export const STARTER_FILES: { path: string; role: string; size: number }[] = [
  { path: "README.md", role: "3단계 설치와 설정 바꾸는 법을 적은 안내서예요", size: 4997 },
  { path: "DESIGN.md", role: "토큰 값과 규칙 전문이에요. Claude 가 화면을 만들기 전에 읽어요", size: 14368 },
  { path: "llms.txt", role: "규칙을 한 줄씩 줄인 요약과 작업 순서예요", size: 3164 },
  { path: "CLAUDE.md.snippet", role: "CLAUDE.md 맨 아래에 붙일 규칙 안내 문구예요", size: 854 },
  { path: ".claude/settings.snippet.json", role: "검사 훅과 권한을 settings.json 에 합칠 조각이에요", size: 374 },
  { path: ".claude/hooks/ds-lint-feedback.mjs", role: "파일을 고칠 때마다 그 파일만 검사해 위반을 Claude 에게 돌려 줘요", size: 2857 },
  { path: ".claude/skills/ds-screen/SKILL.md", role: "화면을 만들 때 규칙을 먼저 읽고 만든 뒤 검사까지 하게 하는 스킬이에요", size: 2631 },
  { path: ".fettle/ds-lint.mjs", role: "검사기 본체예요. Node 만 있으면 돌아요", size: 841475 },
  { path: ".fettle/ds-lint.config.json", role: "검사 범위와 기준 설정이에요", size: 263 },
  { path: ".fettle/tokens.css", role: "기본 토큰이에요. 허용 색을 정하는 기준이 돼요", size: 6630 },
];

/** 영문판. 단계 id 로 짝지어요 */
const STEPS_EN: Record<string, Pick<InstallStep, "title" | "short" | "body" | "note"> & { files?: string[] }> = {
  get: {
    title: "Get it",
    short: "Starter archive",
    body: [
      "An archive that moves this site's rules and checker into your React project.",
      "It holds the rules doc, the guide AI reads, a hook that checks right after each edit, and a checker with nothing else to install.",
      "Press Get starter above and fettle-starter.zip downloads. Node 18 or later is required.",
      "To let AI read the rules without the archive, add the MCP server with one line. Node 20 or later is required.",
    ],
  },
  unpack: {
    title: "Unpack",
    short: "At the project root",
    body: ["Unpack it at the project root.", "Only files with the same name are overwritten. If `.claude/` already exists, the files are merged in."],
    files: ["Terminal"],
  },
  merge: {
    title: "Merge settings",
    short: "Link hooks and guide",
    body: [
      "This step connects things so AI reads the rules and runs the check.",
      "Merge the hook in `.claude/settings.snippet.json` into `.claude/settings.json`. If that file does not exist, just rename the snippet to `settings.json`.",
      "Paste `CLAUDE.md.snippet` at the bottom of `CLAUDE.md`.",
      "You can delete both snippet files once you are done.",
    ],
  },
  check: {
    title: "First check",
    short: "Violations mean it works",
    body: ["If violations show up, it is attached correctly.", "Fix what can be fixed automatically with `--fix`."],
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
    note: "Run these commands inside the Fettle repo. The starter does not include them.",
  },
};
/** 코드 블록 안 주석의 영문판 */
const CODE_EN: Record<string, string> = {
  '# build/figma/push.js 를 use_figma 로 실행': "# run build/figma/push.js with use_figma",
  '# build/figma/pull.js 를 use_figma 로 실행하고 결과를 pulled.json 으로 저장': "# run build/figma/pull.js with use_figma and save the result as pulled.json",
};
const STARTER_ROLE_EN: Record<string, string> = {
  "README.md": "A guide to the 3-step install and how to change settings",
  "DESIGN.md": "Token values and the full rules. Claude reads it before building a screen",
  "llms.txt": "A one-line-per-rule summary and the order of work",
  "CLAUDE.md.snippet": "Rule guide text to paste at the bottom of CLAUDE.md",
  ".claude/settings.snippet.json": "A piece to merge check hooks and permissions into settings.json",
  ".claude/hooks/ds-lint-feedback.mjs": "Checks only the edited file each time and sends violations back to Claude",
  ".claude/skills/ds-screen/SKILL.md": "A skill that reads the rules before building a screen and checks it afterward",
  ".fettle/ds-lint.mjs": "The checker itself. Runs with Node alone",
  ".fettle/ds-lint.config.json": "Check scope and standards settings",
  ".fettle/tokens.css": "Default tokens. They set which colors are allowed",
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
export const roleOf = (f: { path: string; role: string }, lang: "ko" | "en") => (lang === "en" ? STARTER_ROLE_EN[f.path] ?? f.role : f.role);

export const fmtSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);
