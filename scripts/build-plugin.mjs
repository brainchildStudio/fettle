// Claude Code 플러그인과 npm 패키지용 파일을 만든다. 사용: pnpm plugin:build
// 이름과 버전은 brand.json 한 곳에서만 읽고, 아래 파일을 모두 거기서 만들어요. 이름을 바꾸면 brand.json 을 고치고 이 명령을 다시 돌려요.
//   plugin/dist/cli.mjs          검사기까지 묶은 의존성 없는 파일 하나(훅, 명령, Action 이 모두 이걸 써요)
//   plugin/.claude-plugin/plugin.json, plugin/hooks/hooks.json, plugin/bin/<명령>, plugin/skills/ds-screen/SKILL.md
//   .claude-plugin/marketplace.json   레포 루트. `claude plugin marketplace add` 가 읽어요
//   packages/cli/package.json, packages/cli/dist/cli.mjs   npm 패키지(게시는 하지 않아요)
import { chmodSync, copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const brand = JSON.parse(readFileSync(join(ROOT, "brand.json"), "utf8"));
const at = (...p) => join(ROOT, ...p);
const json = (path, data) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
};

const author = { name: brand.owner };
const repoUrl = `https://github.com/${brand.repo}`;

// 1) 번들
const bundle = at("plugin/dist/cli.mjs");
mkdirSync(dirname(bundle), { recursive: true });
await build({
  entryPoints: [at("packages/cli/src/main.ts")],
  outfile: bundle,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node18",
  legalComments: "none",
  minifyWhitespace: true,
  minifySyntax: true,
  ignoreAnnotations: true,
  alias: { "oxc-parser": at("scripts/starter/oxc-parser-shim.mjs") },
  banner: { js: ["#!/usr/bin/env node", 'import { createRequire as __cr } from "node:module";', "const require = __cr(import.meta.url);"].join("\n") },
});
chmodSync(bundle, 0o755);

// 2) 플러그인
json(at("plugin/.claude-plugin/plugin.json"), {
  name: brand.name,
  version: brand.version,
  description: brand.description,
  author,
  homepage: repoUrl,
  repository: repoUrl,
  license: brand.license,
  keywords: ["design-system", "design-tokens", "lint", "hooks"],
});
json(at("plugin/hooks/hooks.json"), {
  hooks: {
    PostToolUse: [{ matcher: "Write|Edit", hooks: [{ type: "command", command: 'node "${CLAUDE_PLUGIN_ROOT}/dist/cli.mjs" hook', timeout: 30 }] }],
  },
});
const bin = at("plugin/bin", brand.name);
mkdirSync(dirname(bin), { recursive: true });
writeFileSync(bin, '#!/bin/sh\nexec node "$(dirname "$0")/../dist/cli.mjs" "$@"\n');
chmodSync(bin, 0o755);
const skill = readFileSync(at("packages/cli/skills/ds-screen/SKILL.md"), "utf8").split("{{CLI}}").join(brand.name).split("{{DISPLAY}}").join(brand.display);
mkdirSync(at("plugin/skills/ds-screen"), { recursive: true });
writeFileSync(at("plugin/skills/ds-screen/SKILL.md"), skill);

// 3) 마켓플레이스(레포 루트)
json(at(".claude-plugin/marketplace.json"), {
  name: brand.marketplace,
  owner: author,
  description: brand.description,
  plugins: [{ name: brand.name, source: "./plugin", description: brand.description, version: brand.version }],
});

// 4) npm 패키지(게시하지 않아요)
json(at("packages/cli/package.json"), {
  name: brand.npm,
  version: brand.version,
  description: brand.description,
  keywords: ["design-system", "design-tokens", "lint", "claude"],
  license: brand.license,
  repository: { type: "git", url: `git+${repoUrl}.git`, directory: "packages/cli" },
  type: "module",
  bin: { [brand.name]: "dist/cli.mjs" },
  files: ["dist"],
  engines: { node: ">=18" },
});
mkdirSync(at("packages/cli/dist"), { recursive: true });
copyFileSync(bundle, at("packages/cli/dist/cli.mjs"));

console.log(`${brand.name} plugin/dist/cli.mjs ${(statSync(bundle).size / 1024).toFixed(0)}KB`);
