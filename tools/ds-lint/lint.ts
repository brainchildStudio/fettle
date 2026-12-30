// 파일 하나, 파일 여러 개를 검사하고 자동 수정을 적용한다. CLI, 훅, 테스트, 쇼케이스 스냅샷이 모두 이 모듈을 쓴다.
// 검사 핵심은 core.ts(Node 없이 돎)에 있고, 여기에는 파일을 읽고 쓰는 부분과 Node 파서 연결만 남겨요.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { unknownPresets } from "../../rules/presets.ts";
import { parseSync } from "oxc-parser";
import postcss from "postcss";
import { host } from "./host.ts";
import { buildScope } from "./node-host.ts";
import { describeConfigured, discoverBaseline, projectDefinedVars } from "./discover.ts";
import { fixSource, lintSource, matchesAny, ruleOn } from "./core.ts";
import { DEFAULT_CONFIG, LINT_EXTENSIONS, SCREEN_EXTENSIONS, UNREAD_EXTENSIONS, type LintConfig, type Violation } from "./types.ts";

// 네이티브 파서는 구문 오류를 던지지 않고 빈 결과를 줘요. 그대로 두면 위반 0건으로 보여요
host.parse = ((...args: Parameters<typeof parseSync>) => {
  const r = parseSync(...args);
  if (r.errors?.length && !r.program.body.length) throw new SyntaxError(r.errors[0].message);
  return r;
}) as never;

export * from "./core.ts";

/** 기준 줄 끝에 붙는 안내: 어느 검사가 켜졌고 어느 것이 왜 꺼졌는지. 예: 켜짐: 색, 대비, 터치 / 꺼짐: 간격(간격 변수 없음) */
function ruleLine(cfg: LintConfig): string {
  const items: [string, string][] = [["color/token-only", "색"], ["contrast/aa", "대비"], ["touch/min-44", "터치"], ["space/scale", "간격"], ["type/scale", "글자"]];
  const why = (id: string) => (cfg.rules?.[id] === "off" ? "설정에서 끔" : id === "color/token-only" && cfg.baseline?.kind === "none" ? "토큰 못 찾음" : id === "space/scale" && cfg.spaceStep === undefined ? "간격 변수 없음" : id === "type/scale" ? "글자 크기 단계 없음" : "설정에 없음");
  const on: string[] = [];
  const off: string[] = [];
  for (const [id, label] of items) {
    if (ruleOn(id, cfg)) on.push(label);
    else off.push(`${label}(${why(id)})`);
  }
  return `켜짐: ${on.join(", ")}${off.length ? ` / 꺼짐: ${off.join(", ")}` : ""}`;
}

/** 직접 적은 tokenScopes 에서 비어 있는 기준 설명과 글자·간격 단계를 토큰 파일에서 읽어 채운다 */
function fillScopes(scopes: LintConfig["tokenScopes"], root: string): LintConfig["tokenScopes"] {
  return scopes?.map((s) => {
    if (s.baseline) return s;
    const built = buildScope(s.tokensCss, root, s.files ? `${s.files.join(", ")} 안에서만` : s.dir ? `${s.dir} 안에서만` : undefined);
    return built ? { ...built, ...s, baseline: built.baseline } : s;
  });
}

/** 설정 파일을 읽는다. file 을 주면 그 파일(앱 레포를 건드리지 않고 밖에서 검사할 때), 아니면 root/ds-lint.config.json.
 * 설치한 프로젝트의 기본은 프리셋 없음 + 프로젝트 토큰 자동 탐색이에요. Fettle 자기 토큰은 설정에 tokens: "builtin" 이라고 적었을 때만 써요. */
export function loadConfig(root: string, file?: string): LintConfig {
  const p = file ? resolve(file) : join(root, "ds-lint.config.json");
  const user = existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as Partial<LintConfig>) : {};
  const cfg: LintConfig = { ...DEFAULT_CONFIG, presets: [], tokens: "auto", ...user, root };
  const bad = unknownPresets(cfg.presets);
  if (bad) throw new Error(`${relative(root, p) || p}: ${bad}`);
  if (cfg.tokens === "builtin" && !cfg.tokensCss && !cfg.tokenVars) return { ...cfg, baseline: { kind: "builtin", files: [], line: "기준: Fettle 내장 토큰" } };
  const tokenScopes = fillScopes(user.tokenScopes, root);
  const finish = (c: LintConfig): LintConfig => (c.baseline ? { ...c, baseline: { ...c.baseline, line: `${c.baseline.line} · ${ruleLine(c)}` } } : c);
  if (cfg.tokensCss || cfg.tokenVars) {
    // 직접 가리킨 경우에도, 프로젝트 소스 어딘가에서 정의해 넣는 변수는 없는 이름으로 오해하지 않아요
    const tokenAllow = [...(user.tokenAllow ?? []), ...projectDefinedVars(root, cfg.include)];
    return finish({ ...cfg, ...(tokenScopes ? { tokenScopes } : {}), tokenAllow, baseline: cfg.baseline ?? (cfg.tokensCss ? describeConfigured(cfg.tokensCss, root) : { kind: "config", files: [], line: "기준: 설정의 tokenVars" }) });
  }
  const d = discoverBaseline(root);
  const spaceStep = user.spaceStep ?? d.scales.spaceStep;
  // 프로젝트가 직접 적은 값이 먼저고, 토큰에서 읽은 값은 비어 있는 자리만 채워요
  return finish({
    ...cfg,
    baseline: d.baseline,
    ...(d.tokensCss ? { tokensCss: d.tokensCss } : {}),
    ...(d.tokenVars ? { tokenVars: d.tokenVars } : {}),
    ...(d.tokenTheme ? { tokenTheme: user.tokenTheme ?? d.tokenTheme } : {}),
    // 폴더별 기준도 프로젝트가 직접 적은 값이 먼저예요
    ...(tokenScopes ? { tokenScopes } : d.scopes ? { tokenScopes: d.scopes.map((s) => ({ ...s, typeScale: user.typeScale ?? s.typeScale, typeTokens: user.typeTokens ?? s.typeTokens, spaceStep: user.spaceStep ?? s.spaceStep, spaceAllow: user.spaceAllow ?? s.spaceAllow })) } : {}),
    ...(d.baseline.kind === "none" ? {} : { tokenAllow: [...(user.tokenAllow ?? []), ...projectDefinedVars(root, cfg.include)] }),
    typeScale: user.typeScale ?? d.scales.typeScale,
    typeTokens: user.typeTokens ?? d.scales.typeTokens,
    spaceStep,
    spaceAllow: user.spaceAllow ?? d.scales.spaceAllow,
  });
}

// ---------- 경로 ----------

export const lintExtensions = (cfg: LintConfig) => cfg.extensions ?? LINT_EXTENSIONS;

/** opts.unread 를 주면 읽지 못해 건너뛴 화면 파일을 거기에 담아요 */
export function collectFiles(paths: string[], root: string, cfg: LintConfig, opts: { noIgnore?: boolean; explicitMd?: boolean; unread?: string[] } = {}): string[] {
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
    } else if (UNREAD_EXTENSIONS.includes(extname(abs))) opts.unread?.push(rel);
    else if (lintExtensions(cfg).includes(extname(abs)) || (opts.explicitMd && extname(abs) === ".md")) out.push(abs);
  };
  for (const p of paths) {
    const abs = resolve(root, p);
    if (!existsSync(abs)) continue;
    visit(abs);
  }
  return out;
}

/** 소스를 읽지 못한 오류인지. 검사기 자체의 오류는 그대로 던져요 */
export const isSyntaxError = (e: unknown) => e instanceof SyntaxError || (e as Error)?.name === "CssSyntaxError";

/** 검사 전에 구문을 확인해요. 깨진 CSS 는 검사기가 조용히 지나가서 여기서 던져요 */
function parsable(rel: string, text: string): string {
  if (extname(rel) === ".css") postcss.parse(text);
  return text;
}

export const lintText = (rel: string, text: string, cfg: LintConfig) => lintSource(rel, parsable(rel, text), cfg);

/** 프로젝트의 파일 목록(root 기준). git 저장소면 .gitignore 를 따라요 */
function projectFiles(root: string, cfg: LintConfig): string[] {
  try {
    const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
    return out.split("\0").filter((f) => f && existsSync(join(root, f)));
  } catch {
    return collectFiles(["."], root, cfg).map((abs) => relative(root, abs).split(sep).join("/"));
  }
}

export const inInclude = (file: string, include: string[]) =>
  include.some((p) => {
    const dir = p.replace(/^\.\//, "").replace(/\/+$/, "");
    return dir === "" || dir === "." || file === dir || file.startsWith(`${dir}/`);
  });

const NOT_SOURCE = /(^|\/)(node_modules|dist|build|out|coverage|storybook-static|\.[^/]*)\//;

/** 검사 범위(include) 밖의 화면 파일. files 를 안 주면 프로젝트 전체에서 찾아요 */
export function outsideInclude(root: string, cfg: LintConfig, files: string[] = projectFiles(root, cfg)): string[] {
  const screen = SCREEN_EXTENSIONS.filter((e) => lintExtensions(cfg).includes(e));
  return files.filter((f) => screen.includes(extname(f)) && !NOT_SOURCE.test(f) && !inInclude(f, cfg.include) && !matchesAny(f, cfg.ignore) && !matchesAny(f, cfg.hookIgnore));
}

export interface LintReport {
  /** 검사한 파일 수 */
  files: number;
  violations: Violation[];
  /** 읽지 못해 검사하지 않은 화면 파일 */
  unread: string[];
  /** 구문 오류로 검사하지 못한 파일 */
  broken: string[];
}

export function lintPaths(paths: string[], root: string, cfg: LintConfig, opts: { noIgnore?: boolean } = {}): LintReport {
  const unread: string[] = [];
  const files = collectFiles(paths, root, cfg, { ...opts, explicitMd: true, unread });
  const violations: Violation[] = [];
  const broken: string[] = [];
  for (const abs of files) {
    const rel = relative(root, abs).split(sep).join("/");
    try {
      violations.push(...lintText(rel, readFileSync(abs, "utf8"), cfg));
    } catch (e) {
      if (!isSyntaxError(e)) throw e;
      broken.push(rel);
    }
  }
  return { files: files.length - broken.length, violations, unread, broken };
}

export function fixPaths(paths: string[], root: string, cfg: LintConfig, opts: { noIgnore?: boolean } = {}): { files: number; applied: Violation[]; remaining: Violation[]; unread: string[]; broken: string[] } {
  const unread: string[] = [];
  const files = collectFiles(paths, root, cfg, { ...opts, explicitMd: true, unread });
  const applied: Violation[] = [];
  const remaining: Violation[] = [];
  const broken: string[] = [];
  for (const abs of files) {
    const rel = relative(root, abs).split(sep).join("/");
    const src = readFileSync(abs, "utf8");
    let r: ReturnType<typeof fixSource>;
    try {
      r = fixSource(rel, parsable(rel, src), cfg);
    } catch (e) {
      if (!isSyntaxError(e)) throw e;
      broken.push(rel);
      continue;
    }
    if (r.text !== src) writeFileSync(abs, r.text);
    applied.push(...r.applied.map((v) => ({ ...v, file: rel })));
    remaining.push(...r.remaining);
  }
  return { files: files.length - broken.length, applied, remaining, unread, broken };
}

