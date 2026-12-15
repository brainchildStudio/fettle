// Node 에서만 하는 일: 토큰 CSS 파일 읽기. import 하면 host 에 꽂혀요.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { host } from "./host.ts";
import { CSS_IMPORT, defsOf } from "./token-exists.ts";
import { colorCount, deriveScales, describeTokens, normalizeColors, readCssTokens, type TokenSet } from "./tokens-read.ts";
import type { LintConfig, TokenScope } from "./types.ts";

/** 토큰 CSS 파일들을 읽는다. 상대 경로로 가져오는 CSS 를 먼저 읽고, 뒤에 나온 값이 앞을 덮어요 */
export function readTokenSet(files: string[], root: string): TokenSet {
  const set: TokenSet = { light: {}, dark: {}, themeVars: 0 };
  const seen = new Set<string>();
  const visit = (abs: string, depth: number) => {
    if (seen.has(abs) || depth > 3 || !existsSync(abs)) return;
    seen.add(abs);
    const src = readFileSync(abs, "utf8");
    for (const m of src.matchAll(CSS_IMPORT)) visit(resolve(dirname(abs), m[1]), depth + 1);
    readCssTokens(src, set, abs);
  };
  for (const f of files) visit(resolve(root, f), 0);
  return set;
}

/** :root 와 @theme 에 적힌 커스텀 속성을 파일들에서 모은다 */
export function readRootVars(files: string[], root: string): Record<string, string> {
  return readTokenSet(files, root).light;
}

/** 토큰 CSS 파일들에서 토큰 한 벌(기준 설명, 테마, 글자·간격 단계)을 만든다. 파일이 없거나 색이 없으면 null */
export function buildScope(files: string[], root: string, note?: string): TokenScope | null {
  const set = readTokenSet(files, root);
  if (!colorCount(set.light) && !set.themeVars) return null;
  const kind = set.themeVars > 0 ? "tailwind" : "css";
  const scales = deriveScales(normalizeColors(set.light));
  return {
    tokensCss: files,
    baseline: { kind, files, line: `${describeTokens(files, set, kind, colorCount(set.light))}${note ? ` · ${note}` : ""}` },
    ...(set.scheme === "dark" && !Object.keys(set.dark).length ? { tokenTheme: "dark" as const } : {}),
    ...(scales.typeScale ? { typeScale: scales.typeScale } : {}),
    ...(scales.typeTokens ? { typeTokens: scales.typeTokens } : {}),
    ...(scales.spaceStep !== undefined ? { spaceStep: scales.spaceStep } : {}),
    ...(scales.spaceAllow ? { spaceAllow: scales.spaceAllow } : {}),
  };
}

/** 파일 하나와 거기서 상대 경로로 가져오는 CSS 가 정의한 이름 */
function collect(abs: string, text: string | undefined, into: Set<string>, seen: Set<string>, depth = 0) {
  if (seen.has(abs) || depth > 4) return;
  seen.add(abs);
  const src = text ?? (existsSync(abs) ? readFileSync(abs, "utf8") : "");
  defsOf(src).forEach((n) => into.add(n));
  for (const m of src.matchAll(CSS_IMPORT)) collect(resolve(dirname(abs), m[1]), undefined, into, seen, depth + 1);
}

host.readRootVars = (cfg: LintConfig) => readRootVars(cfg.tokensCss ?? [], cfg.root ?? process.cwd());
host.readDarkVars = (cfg: LintConfig) => readTokenSet(cfg.tokensCss ?? [], cfg.root ?? process.cwd()).dark;
host.readTokenNames = (cfg: LintConfig) => {
  const names = new Set<string>();
  const seen = new Set<string>();
  const root = cfg.root ?? process.cwd();
  for (const f of cfg.tokensCss ?? []) collect(resolve(root, f), undefined, names, seen);
  return names;
};
host.readImportedNames = (file: string, text: string, cfg: LintConfig) => {
  const names = new Set<string>();
  collect(resolve(cfg.root ?? process.cwd(), file), text, names, new Set());
  return names;
};
host.scopeFromFiles = (files: string[], root: string) => buildScope(files, root, "파일 머리말 ds-tokens");
