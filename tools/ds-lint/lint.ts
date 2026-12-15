// 파일 하나, 파일 여러 개를 검사하고 자동 수정을 적용한다. CLI, 훅, 테스트, 쇼케이스 스냅샷이 모두 이 모듈을 쓴다.
// 검사 핵심은 core.ts(Node 없이 돎)에 있고, 여기에는 파일을 읽고 쓰는 부분과 Node 파서 연결만 남겨요.
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { unknownPresets } from "../../rules/presets.ts";
import { parseSync } from "oxc-parser";
import { host } from "./host.ts";
import "./node-host.ts";
import { describeConfigured, discoverBaseline, projectDefinedVars } from "./discover.ts";
import { fixSource, lintSource, matchesAny } from "./core.ts";
import { DEFAULT_CONFIG, type LintConfig, type Violation } from "./types.ts";

host.parse = parseSync as never;

export * from "./core.ts";

/** 설정 파일을 읽는다. file 을 주면 그 파일(앱 레포를 건드리지 않고 밖에서 검사할 때), 아니면 root/ds-lint.config.json.
 * 설치한 프로젝트의 기본은 프리셋 없음 + 프로젝트 토큰 자동 탐색이에요. 하네스 자기 토큰은 설정에 tokens: "builtin" 이라고 적었을 때만 써요. */
export function loadConfig(root: string, file?: string): LintConfig {
  const p = file ? resolve(file) : join(root, "ds-lint.config.json");
  const user = existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as Partial<LintConfig>) : {};
  const cfg: LintConfig = { ...DEFAULT_CONFIG, presets: [], tokens: "auto", ...user, root };
  const bad = unknownPresets(cfg.presets);
  if (bad) throw new Error(`${relative(root, p) || p}: ${bad}`);
  if (cfg.tokens === "builtin" && !cfg.tokensCss && !cfg.tokenVars) return { ...cfg, baseline: { kind: "builtin", files: [], line: "기준: 하네스 내장 토큰" } };
  if (cfg.tokensCss || cfg.tokenVars) {
    // 직접 가리킨 경우에도, 프로젝트 소스 어딘가에서 정의해 넣는 변수는 없는 이름으로 오해하지 않아요
    const tokenAllow = [...(user.tokenAllow ?? []), ...projectDefinedVars(root, cfg.include)];
    return { ...cfg, tokenAllow, baseline: cfg.baseline ?? (cfg.tokensCss ? describeConfigured(cfg.tokensCss, root) : { kind: "config", files: [], line: "기준: 설정의 tokenVars" }) };
  }
  const d = discoverBaseline(root);
  const spaceStep = user.spaceStep ?? d.scales.spaceStep;
  const noGrid = spaceStep === undefined && (d.baseline.kind === "css" || d.baseline.kind === "design-md" || d.baseline.kind === "tailwind-config");
  // 프로젝트가 직접 적은 값이 먼저고, 토큰에서 읽은 값은 비어 있는 자리만 채워요
  return {
    ...cfg,
    baseline: noGrid ? { ...d.baseline, line: `${d.baseline.line} · 간격 변수가 없어 간격 검사는 꺼짐` } : d.baseline,
    ...(d.tokensCss ? { tokensCss: d.tokensCss } : {}),
    ...(d.tokenVars ? { tokenVars: d.tokenVars } : {}),
    ...(d.tokenTheme ? { tokenTheme: user.tokenTheme ?? d.tokenTheme } : {}),
    // 폴더별 기준도 프로젝트가 직접 적은 값이 먼저예요
    ...(d.scopes && !user.tokenScopes ? { tokenScopes: d.scopes.map((s) => ({ ...s, typeScale: user.typeScale ?? s.typeScale, typeTokens: user.typeTokens ?? s.typeTokens, spaceStep: user.spaceStep ?? s.spaceStep, spaceAllow: user.spaceAllow ?? s.spaceAllow })) } : {}),
    ...(d.baseline.kind === "none" ? {} : { tokenAllow: [...(user.tokenAllow ?? []), ...projectDefinedVars(root, cfg.include)] }),
    typeScale: user.typeScale ?? d.scales.typeScale,
    typeTokens: user.typeTokens ?? d.scales.typeTokens,
    spaceStep,
    spaceAllow: user.spaceAllow ?? d.scales.spaceAllow,
  };
}

// ---------- 경로 ----------

const EXTS = new Set([".ts", ".tsx", ".css"]);

export function collectFiles(paths: string[], root: string, cfg: LintConfig, opts: { noIgnore?: boolean; explicitMd?: boolean } = {}): string[] {
  const out: string[] = [];
  const visit = (abs: string) => {
    const rel = relative(root, abs).split(sep).join("/");
    if (!opts.noIgnore && matchesAny(rel, cfg.ignore)) return;
    const st = statSync(abs);
    if (st.isDirectory()) {
      for (const name of readdirSync(abs).sort()) {
        if (name === "node_modules" || name.startsWith(".")) continue;
        visit(join(abs, name));
      }
    } else if ((cfg.extensions ? cfg.extensions.includes(extname(abs)) : EXTS.has(extname(abs))) || (opts.explicitMd && extname(abs) === ".md")) out.push(abs);
  };
  for (const p of paths) {
    const abs = resolve(root, p);
    if (!existsSync(abs)) continue;
    visit(abs);
  }
  return out;
}

export interface LintReport {
  files: number;
  violations: Violation[];
}

export function lintPaths(paths: string[], root: string, cfg: LintConfig, opts: { noIgnore?: boolean } = {}): LintReport {
  const files = collectFiles(paths, root, cfg, { ...opts, explicitMd: true });
  const violations: Violation[] = [];
  for (const abs of files) {
    const rel = relative(root, abs).split(sep).join("/");
    violations.push(...lintSource(rel, readFileSync(abs, "utf8"), cfg));
  }
  return { files: files.length, violations };
}

export function fixPaths(paths: string[], root: string, cfg: LintConfig, opts: { noIgnore?: boolean } = {}): { files: number; applied: Violation[]; remaining: Violation[] } {
  const files = collectFiles(paths, root, cfg, { ...opts, explicitMd: true });
  const applied: Violation[] = [];
  const remaining: Violation[] = [];
  for (const abs of files) {
    const rel = relative(root, abs).split(sep).join("/");
    const src = readFileSync(abs, "utf8");
    const r = fixSource(rel, src, cfg);
    if (r.text !== src) writeFileSync(abs, r.text);
    applied.push(...r.applied.map((v) => ({ ...v, file: rel })));
    remaining.push(...r.remaining);
  }
  return { files: files.length, applied, remaining };
}

