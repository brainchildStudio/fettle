// MCP 도구가 하는 일을 SDK 와 떼어 둔 순수 함수. 서버, 테스트, Fettle 탭 스냅샷이 모두 이 모듈을 써요.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GROUP_LABEL, RULES, RULE_BY_ID, type Rule } from "../../rules/rules.ts";
import { buildTokens, parseDials, type Dials } from "../../src/tokens/engine.ts";
import { fixSource, lintSource, loadConfig, summarize, type Violation } from "../ds-lint/lint.ts";
import type { LintConfig } from "../ds-lint/types.ts";
import { readTokenSet } from "../ds-lint/node-host.ts";
import { designScore } from "../ds-lint/score.ts";
import { extractComponents, type ComponentInfo } from "./components.ts";
import { unifiedDiff } from "./diff.ts";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const ruleBrief = (r: Rule) => ({ id: r.id, group: GROUP_LABEL[r.group], title: r.title, summary: r.summary, severity: r.severity, fix: r.fix });

export function listRules() {
  return RULES.map(ruleBrief);
}

export function getRule(id: string): Rule | null {
  return RULE_BY_ID[id] ?? null;
}

/** 다이얼 일부만 받아 엔진으로 토큰을 계산한다. 안 준 다이얼은 기본값, 이상한 값은 버려요.
 * 설치한 프로젝트가 자기 토큰(CSS 변수, tailwind.config, DESIGN.md)을 가졌으면 그 토큰을 그대로 돌려줘요. Fettle 엔진 값을 내밀지 않아요. */
export function getTokens(dials: Record<string, unknown> = {}, prefix?: string) {
  const d: Dials = parseDials(dials);
  const c = config();
  const kind = c.baseline?.kind;
  if (kind && kind !== "builtin") {
    const set = c.tokensCss ? readTokenSet(c.tokensCss, projectRoot) : undefined;
    const pick = (all: Record<string, string>) => Object.fromEntries(Object.entries(all).filter(([k]) => !prefix || k.startsWith(prefix)));
    const vars = pick(set?.light ?? c.tokenVars ?? {});
    const dark = pick(set?.dark ?? c.tokenVarsDark ?? {});
    return {
      source: "project" as const,
      baseline: c.baseline?.line,
      ...(c.baseline?.help ? { help: c.baseline.help } : {}),
      note: "이 프로젝트의 토큰이에요. 다이얼은 Fettle 엔진용이라 쓰지 않아요.",
      count: Object.keys(vars).length,
      vars,
      ...(Object.keys(dark).length ? { dark } : {}),
      ...(c.tokenScopes?.length ? { scopes: c.tokenScopes.map((s) => ({ ...(s.dir !== undefined ? { dir: s.dir } : {}), ...(s.files ? { globs: s.files } : {}), files: s.tokensCss })) } : {}),
    };
  }
  const t = buildTokens(d);
  const vars = Object.fromEntries(Object.entries(t.vars).filter(([k]) => !prefix || k.startsWith(prefix)));
  return {
    dials: d,
    count: Object.keys(vars).length,
    vars,
    /** 대비를 맞추려고 엔진이 밀어 준 토큰 */
    contrastFixes: t.fixes,
  };
}

/** 어느 프로젝트를 기준으로 답할지. 레포에서 띄우면 이 레포, npm 패키지(packages/fettle-mcp)는 설치한 프로젝트를 가리켜요.
 * Fettle 자기 컴포넌트와 설정을 번들에 굳히지 않아요. 그러면 설치한 프로젝트가 Fettle 토큰으로 검사돼요. */
let projectRoot = REPO_ROOT;
export const setProjectRoot = (root: string) => {
  projectRoot = resolve(root);
  components = null;
  cfg = null;
};
export const projectRootFromEnv = () => process.env.FETTLE_PROJECT_DIR || process.env.HARNESS_PROJECT_DIR || process.env.CLAUDE_PROJECT_DIR || process.cwd();

let components: ComponentInfo[] | null = null;
let cfg: LintConfig | null = null;
// 컴포넌트 폴더(src/ui)가 없는 프로젝트는 빈 목록이에요
const allComponents = () =>
  (components ??= (() => {
    try {
      return extractComponents(projectRoot);
    } catch {
      return [];
    }
  })());
const config = () => (cfg ??= loadConfig(projectRoot));

export function listComponents() {
  return allComponents().map((c) => ({ name: c.name, file: c.file, description: c.description, props: c.props.map((p) => p.name) }));
}

export function getComponent(name: string): ComponentInfo | null {
  const key = name.toLowerCase();
  return allComponents().find((c) => c.name.toLowerCase() === key) ?? null;
}

const shape = (v: Violation) => ({ line: v.line, col: v.col, rule: v.ruleId, severity: v.severity, message: v.message, how: v.how, fixable: !!v.fix, ...(v.snippet ? { snippet: v.snippet } : {}) });

/** 코드 문자열 하나를 ds-lint 로 검사한다. 파일 이름은 확장자(.tsx, .css)와 보고용으로만 써요. */
export function lintCode(code: string, filename = "snippet.tsx") {
  const c = config();
  const violations = lintSource(filename, code, c);
  const s = summarize(violations);
  return { file: filename, baseline: c.baseline?.line, ...(c.baseline?.help ? { help: c.baseline.help } : {}), score: designScore(s.errors, s.warnings), summary: { violations: s.violations, errors: s.errors, warnings: s.warnings, fixable: s.fixable, byRule: s.byRule }, violations: violations.map(shape) };
}

/** --fix 와 같은 자동 수정을 문자열에 적용하고 diff 로 돌려준다. 파일은 쓰지 않아요. */
export function suggestFix(code: string, filename = "snippet.tsx") {
  const r = fixSource(filename, code, config());
  const left = summarize(r.remaining);
  return {
    file: filename,
    changed: r.text !== code,
    appliedCount: r.applied.length,
    applied: r.applied.map((v) => ({ line: v.line, rule: v.ruleId, how: v.how })),
    diff: unifiedDiff(filename, code, r.text),
    fixedCode: r.text,
    remaining: { count: left.violations, score: designScore(left.errors, left.warnings), violations: r.remaining.map(shape) },
  };
}

/** 리소스: 프로젝트 루트의 llms.txt, DESIGN.md. 없으면 없다고 알려 줘요 */
export const readRepoFile = (name: "llms.txt" | "DESIGN.md") => {
  const p = join(projectRoot, name);
  return existsSync(p) ? readFileSync(p, "utf8") : `이 프로젝트(${projectRoot})에는 ${name} 이 없어요.`;
};
