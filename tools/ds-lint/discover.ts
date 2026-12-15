// 검사할 프로젝트의 토큰(기준)을 스스로 찾는다. Node 에서만 돌아요.
// 순서: 설정의 tokensCss > 색 변수(:root, Tailwind v4 @theme)가 가장 많은 CSS > DESIGN.md 머리말 > 없음.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { readTokenSet } from "./node-host.ts";
import { defsOf } from "./token-exists.ts";
import { colorToHex, deriveScales, designMdTokens, normalizeColors, type DerivedScales, type TokenSet } from "./tokens-read.ts";
import type { Baseline } from "./types.ts";

const SKIP_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage", "public", "vendor", "storybook-static"]);
const MAX_DEPTH = 4;
const MAX_CSS = 400;
/** 색 변수가 이만큼은 있어야 토큰 파일로 봐요 (리셋 CSS 가 걸리지 않게) */
const MIN_COLORS = 2;

export interface Discovery {
  baseline: Baseline;
  /** css, tailwind: 읽을 CSS 파일(검사 루트 기준) */
  tokensCss?: string[];
  /** design-md: 머리말에서 읽은 색 */
  tokenVars?: Record<string, string>;
  tokenTheme?: "light" | "dark";
  scales: DerivedScales;
}

const rel = (root: string, abs: string) => relative(root, abs).split(sep).join("/");

function walk(root: string): { css: string[]; md: string[] } {
  const css: string[] = [];
  const md: string[] = [];
  const visit = (dir: string, depth: number) => {
    let names: string[];
    try {
      names = readdirSync(dir).sort();
    } catch {
      return;
    }
    for (const name of names) {
      if (name.startsWith(".") || SKIP_DIRS.has(name)) continue;
      const abs = join(dir, name);
      let st;
      try {
        st = statSync(abs);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        if (depth < MAX_DEPTH) visit(abs, depth + 1);
      } else if (name.endsWith(".css") && css.length < MAX_CSS) css.push(abs);
      else if (depth <= 1 && /^design\.md$/i.test(name)) md.push(abs);
    }
  };
  visit(root, 0);
  return { css, md };
}

const colorCount = (vars: Record<string, string>) => Object.values(vars).filter((v) => colorToHex(v) !== null).length;
const depthOf = (p: string) => p.split(sep).length;

function describe(files: string[], set: TokenSet, kind: "css" | "tailwind" | "config", n: number): string {
  const what = kind === "tailwind" ? "Tailwind @theme" : ":root 변수";
  const dark = Object.keys(set.dark).length ? ", 어두운 테마 있음" : "";
  return `기준: ${files.join(", ")} (${what}, 색 ${n}개${dark})`;
}

/** 설정이 직접 가리킨 토큰 CSS 를 설명한다 */
export function describeConfigured(files: string[], root: string): Baseline {
  const set = readTokenSet(files, root);
  return { kind: "config", files, line: describe(files, set, "config", colorCount(set.light)) };
}

export const NO_BASELINE_HELP =
  "이 프로젝트에서 토큰을 찾지 못했어요. 색을 토큰과 견주는 검사는 꺼 두었고, 간격, 터치 영역, 대비만 봐요. " +
  "토큰 CSS(:root 의 --color-... 변수), Tailwind v4 @theme, DESIGN.md 머리말(colors)이 있으면 자동으로 읽어요. " +
  '파일이 다른 곳에 있으면 ds-lint.config.json 에 {"tokensCss": ["경로"]} 로 알려 줘요.';

export function discoverBaseline(root: string): Discovery {
  const { css, md } = walk(root);
  const byDepth = (a: string, b: string) => depthOf(rel(root, a)) - depthOf(rel(root, b)) || a.localeCompare(b);
  const read = css.map((abs) => {
    const set = readTokenSet([abs], "/");
    return { abs, set, colors: colorCount(set.light) };
  });
  const usable = read.filter((r) => r.colors >= MIN_COLORS || r.set.themeVars >= MIN_COLORS);

  // 색 변수가 가장 많은 파일(가져오는 CSS 까지 센 값). 같으면 경로에 token 이 든 쪽, 그다음 얕은 쪽.
  // 이름만 보고 고르면 앱이 실제로 쓰는 CSS 대신 작은 tokens.css 가 걸려서, 이름은 동점일 때만 봐요
  const score = (r: { colors: number; set: TokenSet }) => Math.max(r.colors, r.set.themeVars);
  const ranked = [...usable].sort((a, b) => score(b) - score(a) || Number(/token/i.test(rel(root, b.abs))) - Number(/token/i.test(rel(root, a.abs))) || byDepth(a.abs, b.abs));
  const picked = ranked.slice(0, 1);
  const others = ranked.slice(1, 3).map((r) => rel(root, r.abs));
  if (picked.length) {
    const files = picked.map((r) => rel(root, r.abs));
    const set = readTokenSet(files, root);
    const kind = set.themeVars > 0 ? "tailwind" : "css";
    const light = normalizeColors(set.light);
    return {
      baseline: { kind, files, line: describe(files, set, kind, colorCount(set.light)) + (others.length ? ` · 다른 후보 ${others.join(", ")}` : "") },
      tokensCss: files,
      tokenTheme: set.scheme === "dark" && !Object.keys(set.dark).length ? "dark" : undefined,
      scales: deriveScales(light),
    };
  }

  for (const abs of md.sort(byDepth)) {
    const t = designMdTokens(readFileSync(abs, "utf8"));
    if (!t) continue;
    const file = rel(root, abs);
    return {
      baseline: { kind: "design-md", files: [file], line: `기준: ${file} 머리말 (색 ${Object.keys(t.vars).length}개. 변수 이름이 없어 바꿀 토큰 이름만 알려요)` },
      tokenVars: t.vars,
      scales: t.scales,
    };
  }

  return { baseline: { kind: "none", files: [], line: "기준: 찾지 못함 (색 검사 꺼짐)", help: NO_BASELINE_HELP }, scales: {} };
}

const SRC_EXT = /\.(?:tsx?|jsx?|mjs|css|html)$/;
const MAX_SRC = 3000;

/** 프로젝트 소스 어디선가 정의한 CSS 변수 이름(다른 파일의 style 객체, setProperty, 지역 선언).
 * token/exists 가 같은 파일만 보면 다른 컴포넌트에서 넣어 주는 변수를 없는 이름으로 오해해서, 자동 탐색일 때만 이 이름들을 통과시켜요 */
export function projectDefinedVars(root: string, include: string[]): string[] {
  const names = new Set<string>();
  let count = 0;
  const visit = (dir: string) => {
    let entries: string[];
    try {
      entries = readdirSync(dir).sort();
    } catch {
      return;
    }
    for (const name of entries) {
      if (count >= MAX_SRC || name.startsWith(".") || SKIP_DIRS.has(name)) continue;
      const abs = join(dir, name);
      let st;
      try {
        st = statSync(abs);
      } catch {
        continue;
      }
      if (st.isDirectory()) visit(abs);
      else if (SRC_EXT.test(name) && st.size < 500_000) {
        count++;
        defsOf(readFileSync(abs, "utf8")).forEach((n) => names.add(n));
      }
    }
  };
  for (const inc of include) visit(join(root, inc));
  return [...names].sort();
}
