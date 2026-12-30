// MCP 서버를 npm 패키지용 파일 하나(dist/index.js)로 묶는다. 사용: pnpm mcp:pack
// Fettle 자기 컴포넌트, 설정, 문서는 번들에 굳히지 않아요. 실행할 때 설치한 프로젝트에서 읽어서, 그 프로젝트의 토큰이 기준이에요.
// oxc-parser(네이티브)는 플러그인 번들과 같은 순수 JS 파서로 바꿔 끼워서, 설치할 의존성이 하나도 없어요.
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const OUT = join(HERE, "dist/index.js");

rmSync(join(HERE, "dist"), { recursive: true, force: true });
mkdirSync(join(HERE, "dist"), { recursive: true });
await build({
  entryPoints: [join(HERE, "src/main.ts")],
  outfile: OUT,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  legalComments: "none",
  minifyWhitespace: true,
  minifySyntax: true,
  ignoreAnnotations: true,
  alias: { "oxc-parser": join(ROOT, "scripts/starter/oxc-parser-shim.mjs") },
  banner: {
    js: ["#!/usr/bin/env node", 'import { createRequire as __cr } from "node:module";', "const require = __cr(import.meta.url);"].join("\n"),
  },
});
const { chmodSync, statSync } = await import("node:fs");
chmodSync(OUT, 0o755);
console.log(`fettle-mcp dist/index.js ${(statSync(OUT).size / 1024).toFixed(0)}KB`);
