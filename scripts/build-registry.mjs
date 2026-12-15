// shadcn 레지스트리를 만들어 public/r/ 에 써요. 사용: pnpm registry:build
// 받는 쪽: npx shadcn@latest add https://fettle.brainchild.studio/r/<분야>-<위젯 id>.json
//
// src/widgets/*/catalog.ts 의 위젯마다 import 를 끝까지 따라가 필요한 공용 파일을 모으고, 공용 묶음은 항목으로 나눠 registryDependencies 로 이어요.
//   fettle-theme   CSS 변수(토큰), Tailwind 이름 연결, 유틸리티, 컴포넌트 CSS
//   fettle-tokens  토큰 엔진과 useTokens(Provider 없이도 기본값으로 돌아요)
//   fettle-motion  src/motion 전체
//   fettle-ui      src/ui 컴포넌트(cn 제외)
//   fettle-cn      src/ui/cn.ts
//   fettle-format  src/format.ts
//   fettle-<분야>-shared  분야 폴더 안의 공용 파일(_shared.ts 같은 것)
// 위젯이 늘면 다시 돌리기만 하면 따라가요. 알 수 없는 새 공용 폴더도 fettle-<폴더> 항목이 저절로 생겨요.
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSync } from "oxc-parser";
import postcss from "postcss";
import { REGISTRY_BASE, itemUrl, widgetItemName } from "./registry-url.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/r");
const SCHEMA_ITEM = "https://ui.shadcn.com/schema/registry-item.json";
const SCHEMA_REGISTRY = "https://ui.shadcn.com/schema/registry.json";
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const NPM = { ...pkg.devDependencies, ...pkg.dependencies };
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const exists = (rel) => existsSync(join(ROOT, rel)) && statSync(join(ROOT, rel)).isFile();
const list = (rel) => (existsSync(join(ROOT, rel)) ? readdirSync(join(ROOT, rel)).sort() : []);
const fail = (msg) => {
  throw new Error(`registry:build ${msg}`);
};

// ---------- 1) 카탈로그에서 위젯 목록 ----------
const str = (obj, key) => new RegExp(`\\b${key}:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(obj)?.[1];
const widgets = [];
for (const dir of list("src/widgets")) {
  const cat = `src/widgets/${dir}/catalog.ts`;
  if (!exists(cat)) continue;
  const src = read(cat);
  const slug = str(/domain:\s*Domain\s*=\s*\{[^}]*\}/.exec(src)?.[0] ?? "", "slug") ?? dir;
  const domainName = str(/domain:\s*Domain\s*=\s*\{[^}]*\}/.exec(src)?.[0] ?? "", "name") ?? slug;
  const body = src.slice(src.indexOf("entries"));
  for (const m of body.matchAll(/\{\s*id:\s*"[^]*?Component:\s*(\w+)\s*\}/g)) {
    const e = m[0];
    const id = str(e, "id");
    const file = str(e, "file");
    if (!file) continue;
    const path = `src/widgets/${file.includes("/") ? file : `finance/${file}`}`;
    const abs = ["tsx", "ts"].map((x) => `${path}.${x}`).find(exists);
    if (!abs) fail(`위젯 파일이 없어요: ${path} (${slug}/${id})`);
    widgets.push({ name: widgetItemName(slug, id), domain: slug, domainName, id, title: str(e, "title") ?? id, description: str(e, "description") ?? "", size: str(e, "size"), category: str(e, "category"), tokens: [...(/tokens:\s*\[([^\]]*)\]/.exec(e)?.[1].matchAll(/"([^"]+)"/g) ?? [])].map((x) => x[1]), component: m[1], file: abs });
  }
}
if (!widgets.length) fail("카탈로그에서 위젯을 하나도 못 찾았어요");
const names = new Set();
for (const w of widgets) {
  if (names.has(w.name)) fail(`위젯 항목 이름이 겹쳐요: ${w.name}`);
  names.add(w.name);
}
const widgetByFile = new Map(widgets.map((w) => [w.file, w]));

// ---------- 2) import 따라가기 ----------
const SEEDS = [...widgets.map((w) => w.file), ...["motion", "ui"].flatMap((d) => list(`src/${d}`).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts") && !f.endsWith(".test.tsx")).map((f) => `src/${d}/${f}`)), "src/format.ts", "src/tokens/engine.ts", "src/tokens/color.ts", "src/tokens/context.ts", "src/tokens/useTokens.ts"];
const resolveLocal = (from, spec) => {
  const base = spec.startsWith("@/") ? posix.join("src", spec.slice(2)) : posix.join(posix.dirname(from), spec);
  const stripped = base.replace(/\.tsx?$/, "");
  return [base, `${stripped}.ts`, `${stripped}.tsx`, `${stripped}/index.ts`, `${stripped}/index.tsx`].find((c) => exists(c) && /\.tsx?$/.test(c));
};
const importsOf = (rel, code) => {
  const { module: m } = parseSync(rel, code);
  const specs = [...m.staticImports.map((i) => i.moduleRequest.value), ...m.staticExports.flatMap((e) => e.entries.map((x) => x.moduleRequest?.value).filter(Boolean)), ...m.dynamicImports.map((d) => code.slice(d.moduleRequest.start, d.moduleRequest.end).replace(/^["'`]|["'`]$/g, ""))];
  return specs;
};
const pkgOf = (spec) => (spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);

const edges = new Map(); // 파일 -> 따라간 로컬 파일들
const npmOf = new Map(); // 파일 -> npm 패키지들
const queue = [...SEEDS];
const seen = new Set();
while (queue.length) {
  const f = queue.pop();
  if (seen.has(f)) continue;
  if (!exists(f)) fail(`파일이 없어요: ${f}`);
  seen.add(f);
  const code = f === "src/tokens/useTokens.ts" ? USE_TOKENS_SOURCE() : read(f);
  const locals = new Set();
  const pk = new Set();
  for (const spec of importsOf(f, code)) {
    if (spec.startsWith("@/") || spec.startsWith(".")) {
      const r = resolveLocal(f, spec);
      if (!r) fail(`import 를 못 풀었어요: ${f} -> ${spec}`);
      locals.add(r);
      queue.push(r);
    } else if (!spec.startsWith("node:")) pk.add(pkgOf(spec));
  }
  edges.set(f, locals);
  npmOf.set(f, pk);
}

// ---------- 3) 파일이 속할 묶음 ----------
const entryOwner = (f) => widgetByFile.get(f);
function groupOf(f) {
  const w = entryOwner(f);
  if (w) return w.name;
  if (f === "src/ui/cn.ts") return "fettle-cn";
  if (f === "src/format.ts") return "fettle-format";
  const m = /^src\/widgets\/([^/]+)\//.exec(f);
  if (m) return `fettle-${m[1]}-shared`;
  const seg = f.split("/")[1].replace(/\.tsx?$/, "");
  return `fettle-${seg}`;
}
const groups = new Map(); // 이름 -> { files:Set, kind }
for (const f of seen) {
  const g = groupOf(f);
  if (!groups.has(g)) groups.set(g, { name: g, files: new Set() });
  groups.get(g).files.add(f);
}

// ---------- 4) 받는 쪽에서 안 부딪히게 소스 다듬기 ----------
// Fettle 의 Tailwind 이름 중 shadcn 기본과 겹치는 것(secondary, accent, text-sm 같은 글자 크기)은 hx- 를 붙여 따로 둬요.
// 토큰 변수 --text-xs ~ --text-3xl 은 Tailwind 기본 글자 크기 변수와 같아서 --hx-text-* 로 바꿔요.
const CLASS_PREFIX = "text|bg|border|ring|fill|stroke|outline|from|to|via|decoration|divide|shadow|caret|accent";
const rewrite = (s) =>
  s
    .replace(/\bvar\(--text-(xs|sm|base|lg|xl|2xl|3xl)\)/g, "var(--hx-text-$1)")
    .replace(new RegExp(`\\b(${CLASS_PREFIX})-(secondary|accent)(?![\\w-])`, "g"), "$1-hx-$2")
    .replace(/\btext-(sm|base|lg|xl)(?![\w-])/g, "text-hx-$1");
const relImports = (s) => s.replace(/(from\s*["']\.{1,2}\/[^"']*?)\.ts(["'])/g, "$1$2").replace(/(import\s*["']\.{1,2}\/[^"']*?)\.ts(["'])/g, "$1$2");
const sourceOf = (f) => {
  if (f === "src/tokens/useTokens.ts") return USE_TOKENS_SOURCE();
  return relImports(rewrite(read(f)));
};

// 원본 useTokens 는 TokenProvider 가 없으면 던져요. 받는 쪽엔 Provider 가 없으니 기본 토큰으로 도는 판을 대신 실어요.
function USE_TOKENS_SOURCE() {
  return `import { useContext } from "react";
import { TokenContext, type TokenCtx } from "./context";
import { DEFAULT_DIALS, buildTokens } from "./engine";

// Provider 없이도 쓰도록 기본 다이얼의 토큰을 돌려줘요. 다이얼을 바꾸려면 TokenContext.Provider 로 감싸요.
const none = () => {};
const FALLBACK: TokenCtx = {
  dials: DEFAULT_DIALS,
  tokens: buildTokens(DEFAULT_DIALS),
  isDefault: true,
  set: none,
  reset: none,
  applyPreset: none,
  copyLink: async () => false,
  panelOpen: false,
  setPanelOpen: none,
  toasts: [],
  toast: none,
  history: { back: 0, fwd: 0 },
  undo: none,
  redo: none,
};

export function useTokens(): TokenCtx {
  return useContext(TokenContext) ?? FALLBACK;
}
`;
}

// ---------- 5) CSS: 한 파일(fettle.css)로 실어 보내요 ----------
// shadcn 의 css/cssVars 필드는 변수마다 @theme 줄을 덧붙이고 @keyframes 를 @theme 안으로 옮겨서 애니메이션이 사라져요.
// 그래서 CSS 는 원문 그대로 파일 하나에 담고, 받는 쪽 CSS 에는 @import 한 줄만 넣어요.
const { toCss } = await import("../src/tokens/export.ts");
const { DEFAULT_DIALS } = await import("../src/tokens/engine.ts");
const SIZES = "xs|sm|base|lg|xl|2xl|3xl";
const tokensCss = toCss(DEFAULT_DIALS).replace(new RegExp(`^(\\s+)--text-(${SIZES}):`, "gm"), "$1--hx-text-$2:");

const stylesCss = postcss.parse(read("src/styles.css"));
const themeLines = [];
const extras = []; // @utility, @property, @keyframes, 몇몇 클래스
stylesCss.each((n) => {
  if (n.type === "atrule" && n.name === "theme" && n.params === "inline") {
    n.each((d) => {
      if (d.type !== "decl") return;
      const color = /^--color-(.+)$/.exec(d.prop);
      const size = /^--text-(sm|base|lg|xl)(--line-height)?$/.exec(d.prop);
      if (color) themeLines.push(`  --color-${/^(secondary|accent)$/.test(color[1]) ? "hx-" : ""}${color[1]}: ${d.value};`);
      else if (size) themeLines.push(`  --text-hx-${size[1]}${size[2] ?? ""}: ${d.value};`);
    });
  } else if (n.type === "atrule" && /^(utility|property|keyframes)$/.test(n.name)) extras.push(n.toString());
  else if (n.type === "rule" && /^\.(ring-sel|widget-beam|shelf-grid|bento)\b/.test(n.selector)) extras.push(n.toString());
  // 위젯 격자: 좁은 폭에서 열과 여백을 줄이는 @container 도 같이 보내요
  else if (n.type === "atrule" && n.name === "container" && /\.bento\b/.test(n.toString())) extras.push(n.toString());
});
if (!themeLines.length) fail("src/styles.css 에서 @theme inline 을 못 찾았어요");
const FETTLE_CSS = [
  "/* Fettle 위젯용 CSS. 토큰 변수(밝기는 .dark), Tailwind 이름 연결, 유틸리티, 컴포넌트 클래스예요.",
  " * shadcn 기본 이름과 겹치는 secondary, accent, 글자 크기 sm~xl 은 hx- 를 붙여 따로 뒀어요(hx-secondary, text-hx-sm). */",
  rewrite(tokensCss.replace(/^\/\*[^]*?\*\/\n/, "")),
  `@theme inline {\n${themeLines.join("\n")}\n}`,
  extras.join("\n"),
  rewrite(read("src/ui/ui.css")),
].join("\n\n");

// ---------- 6) 항목 만들기 ----------
const fileEntry = (f) => ({ path: f, type: f.startsWith("src/widgets/") || f.startsWith("src/ui/") && f !== "src/ui/cn.ts" ? "registry:component" : "registry:lib", content: sourceOf(f), target: f });

const depsFor = (files) => {
  const own = new Set(files);
  const items = new Set();
  const npm = new Set();
  for (const f of files) {
    for (const t of edges.get(f) ?? []) if (!own.has(t)) items.add(groupOf(t));
    for (const p of npmOf.get(f) ?? []) npm.add(p);
  }
  npm.delete("react");
  npm.delete("react-dom");
  return { items, npm };
};
const versioned = (p) => {
  const v = NPM[p];
  if (!v) fail(`package.json 에 없는 패키지를 써요: ${p}`);
  return `${p}@${v}`;
};

const items = [];
const sorted = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
for (const g of sorted) {
  const files = [...g.files].sort();
  const { items: deps, npm } = depsFor(files);
  const w = widgets.find((x) => x.name === g.name);
  if (w) deps.add("fettle-theme");
  if (g.name === "fettle-tokens") deps.add("fettle-theme");
  const item = {
    $schema: SCHEMA_ITEM,
    name: g.name,
    type: w ? "registry:block" : "registry:lib",
    title: w ? w.title : g.name,
    description: w ? w.description : `Fettle 공용 묶음(${g.name.replace(/^fettle-/, "")}). 위젯이 끌어와요`,
    dependencies: [...npm].sort().map(versioned),
    registryDependencies: [...deps].sort().map((n) => itemUrl(n)),
    files: files.map(fileEntry),
  };
  if (w) {
    item.categories = [w.domain, w.category].filter(Boolean);
    item.meta = { domain: w.domain, id: w.id, size: w.size, tokens: w.tokens };
    item.docs = `${w.title}: import { ${w.component} } from "@/${w.file.replace(/^src\//, "").replace(/\.tsx?$/, "")}"`;
  }
  items.push(item);
}

items.push({
  $schema: SCHEMA_ITEM,
  name: "fettle-theme",
  type: "registry:theme",
  title: "Fettle 토큰",
  description: "기본 프리셋의 색, 간격, 모서리, 모션 변수와 위젯이 쓰는 Tailwind 이름, 유틸리티, 컴포넌트 CSS예요",
  files: [{ path: "registry/fettle.css", type: "registry:file", target: "src/fettle/fettle.css", content: FETTLE_CSS }],
  css: { '@import "@/fettle/fettle.css"': {} },
});

// 순환과 빠진 항목 확인
const byName = new Map(items.map((i) => [i.name, i]));
const nameOfUrl = (u) => u.slice(u.lastIndexOf("/") + 1).replace(/\.json$/, "");
for (const it of items)
  for (const u of it.registryDependencies ?? []) {
    if (!byName.has(nameOfUrl(u))) fail(`없는 항목을 가리켜요: ${it.name} -> ${u}`);
  }
const visiting = new Set();
const done = new Set();
const dfs = (n, trail) => {
  if (done.has(n)) return;
  if (visiting.has(n)) fail(`항목이 서로를 물고 있어요: ${[...trail, n].join(" -> ")}`);
  visiting.add(n);
  for (const u of byName.get(n).registryDependencies ?? []) dfs(nameOfUrl(u), [...trail, n]);
  visiting.delete(n);
  done.add(n);
};
for (const it of items) dfs(it.name, []);

// ---------- 7) 쓰기 ----------
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
let total = 0;
for (const it of items) {
  const text = `${JSON.stringify(it, null, 2)}\n`;
  total += Buffer.byteLength(text);
  const bad = /\/Users\/|\/private\/tmp/.exec(text);
  if (bad) fail(`${it.name} 에 로컬 경로가 들어갔어요: ${bad[0]}`);
  writeFileSync(join(OUT, `${it.name}.json`), text);
}
const index = {
  $schema: SCHEMA_REGISTRY,
  name: "fettle",
  homepage: REGISTRY_BASE,
  items: items.map(({ $schema, files, css: _css, ...rest }) => ({ ...rest, ...(files ? { files: files.map(({ content, ...f }) => f) } : {}) })),
};
writeFileSync(join(OUT, "registry.json"), `${JSON.stringify(index, null, 2)}\n`);
console.log(`registry ${items.length}개 항목(위젯 ${widgets.length}개), ${(total / 1024).toFixed(0)}KB -> ${relative(ROOT, OUT)}/  기준 주소 ${REGISTRY_BASE}`);
