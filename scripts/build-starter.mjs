// Fettle 스타터 묶음을 만들어 public/fettle-starter.zip 으로 쓴다. 사용: pnpm starter:build
// 고정 파일은 starter/ 에서 가져오고, 규칙 문서(DESIGN.md, llms.txt, tokens.css)는 규칙 원천에서 만들고,
// 검사기는 tools/ds-lint 를 esbuild 로 의존성 없는 파일 하나(.fettle/ds-lint.mjs)로 묶는다.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { zipSync, strToU8 } from "fflate";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/fettle-starter.zip");
const PREFIX = "fettle-starter";
const files = new Map(); // zip 안 경로 -> Uint8Array

// 1) 고정 파일
const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
for (const p of walk(join(ROOT, "starter")).sort()) files.set(relative(join(ROOT, "starter"), p).split("\\").join("/"), readFileSync(p));

// 2) 규칙 문서. 원문의 Fettle 레포 전용 표현은 묶음에 맞게 바꾸고, 바뀌지 않으면 빌드를 멈춰 원문이 달라진 것을 알려요.
const { llmsTxt } = await import("../rules/render.ts");
const { toCss, toDesignMd } = await import("../src/tokens/export.ts");
const { DEFAULT_DIALS } = await import("../src/tokens/engine.ts");
const swap = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`스타터 문서 치환 대상이 사라졌어요: ${from.slice(0, 40)}`);
  return text.split(from).join(to);
};
const CLI = "node .fettle/ds-lint.mjs";

let design = toDesignMd(DEFAULT_DIALS);
design = swap(design, "아래 규칙은 `rules/rules.ts` 한 곳에서 나와요. 사람은 이 문서로, AI 는 `llms.txt` 와 스킬로, 검사기는 같은 원천으로 읽어요.", "아래 규칙은 `.fettle/ds-lint.mjs` 가 그대로 검사해요. 사람은 이 문서로, AI 는 `llms.txt` 와 스킬로 읽어요.");
design = design.split("`pnpm ds-lint").join(`\`${CLI}`);

let llms = llmsTxt();
llms = swap(llms, "- [rules/rules.ts](rules/rules.ts): 규칙 원천. 규칙을 바꾸려면 여기만 고치고 `pnpm rules:build` 를 돌려요.\n- [src/ui/index.ts](src/ui/index.ts): 화면은 `@/ui` 컴포넌트로만 만들어요. 필요한 게 없으면 먼저 컴포넌트를 더해요.\n- [docs/korean-style.md](docs/korean-style.md): 화면 문구 규칙. 버튼은 명사형, 설명은 해요체예요.\n", "- [.fettle/tokens.css](.fettle/tokens.css): 토큰 이름과 값이에요.\n- 프로젝트에 이미 있는 UI 컴포넌트를 먼저 써요. 필요한 게 없으면 먼저 컴포넌트를 더해요.\n");
llms = swap(llms, "- `fixtures/` 는 규칙을 일부러 어긴 시연용 파일이라 훅이 건너뛰어요.\n", "");
llms = swap(llms, "`pnpm ds-lint <바꾼 파일>`", `\`${CLI} <바꾼 파일>\``);
llms = swap(llms, "# Fettle\n", "# Fettle 스타터\n");
llms = swap(llms, "디자인 규칙을 사람이 아니라 시스템이 지키게 하는 작은 금융 UI 시스템이에요.", "디자인 규칙을 사람이 아니라 시스템이 지키게 하는 Fettle 예요.");

files.set("DESIGN.md", strToU8(design));
files.set("llms.txt", strToU8(llms));
files.set(".fettle/tokens.css", strToU8(toCss(DEFAULT_DIALS)));

// 3) 검사기 번들. oxc-parser(네이티브)는 순수 JS 파서로 바꿔 끼워 Node 18+ 에서 파일 하나로 돌아요.
const bundle = await build({
  entryPoints: [join(ROOT, "tools/ds-lint/cli.ts")],
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
  target: "node18",
  legalComments: "none",
  alias: { "oxc-parser": join(ROOT, "scripts/starter/oxc-parser-shim.mjs") },
  banner: {
    js: [
      "// ds-lint (Fettle 스타터). 의존성 없는 단일 파일이에요. 사용: node .fettle/ds-lint.mjs <파일|폴더> [--fix] [--json]",
      'import { createRequire as __cr } from "node:module";',
      'import { dirname as __dn, join as __jn } from "node:path";',
      'import { fileURLToPath as __fu } from "node:url";',
      "const require = __cr(import.meta.url);",
      'if (!process.argv.includes("--config")) process.argv.push("--config", __jn(__dn(__fu(import.meta.url)), "ds-lint.config.json"));',
    ].join("\n"),
  },
});
let code = bundle.outputFiles[0].text.replace(/^#!.*\n/, "");
files.set(".fettle/ds-lint.mjs", strToU8(code));

// 4) zip. 순서와 시각을 고정해 같은 입력이면 같은 파일이 나와요.
const tree = {};
for (const [name, data] of [...files].sort(([a], [b]) => a.localeCompare(b))) tree[`${PREFIX}/${name}`] = [typeof data === "string" ? strToU8(data) : data, { mtime: new Date("2026-01-01T00:00:00Z"), level: 9 }];
mkdirSync(dirname(OUT), { recursive: true });
const zip = zipSync(tree);
writeFileSync(OUT, zip);
console.log(`fettle-starter.zip ${(zip.length / 1024).toFixed(0)}KB, 파일 ${files.size}개`);
for (const name of [...files.keys()].sort()) console.log(`  ${name}`);
