// 바뀐 파일에 ds-lint 를 돌려 기준(PR 이 갈라진 지점)과 견준다. git 에서 기준 파일을 꺼내요.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { lintPaths, lintSource, loadConfig, matchesAny, type LintConfig } from "../ds-lint/lint.ts";
import { evaluateLint, type FileCheck, type LintResult } from "./check.ts";

const git = (root: string, args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

/** 기준 커밋. 이름을 주면 그 이름과 HEAD 의 공통 조상, 안 주면 origin/main(없으면 main) 과의 공통 조상 */
export function resolveBase(root: string, ref?: string): string {
  const candidates = ref ? [ref] : ["origin/main", "main"];
  for (const c of candidates) {
    try {
      return git(root, ["merge-base", c, "HEAD"]).trim();
    } catch {
      // 다음 후보
    }
  }
  throw new Error(`기준 커밋을 못 찾았어요 (${candidates.join(", ")}). --base 로 알려 주세요.`);
}

/** 기준과 달라진 파일: 커밋한 것, 아직 커밋 안 한 것, 새로 만든 것 */
export function changedFiles(root: string, base: string): string[] {
  const tracked = git(root, ["diff", "--name-only", "--diff-filter=ACMR", base]).split("\n");
  const fresh = git(root, ["ls-files", "--others", "--exclude-standard"]).split("\n");
  return [...new Set([...tracked, ...fresh].filter(Boolean))].sort();
}

const LINTABLE = new Set([".ts", ".tsx", ".css"]);

export function inScope(file: string, cfg: LintConfig): boolean {
  if (!LINTABLE.has(extname(file))) return false;
  if (!cfg.include.some((p) => file === p || file.startsWith(p.replace(/\/?$/, "/")))) return false;
  return !matchesAny(file, cfg.ignore) && !matchesAny(file, cfg.hookIgnore);
}

export function runLint(root: string, baseRef?: string): LintResult & { base: string } {
  const base = resolveBase(root, baseRef);
  const cfg = loadConfig(root);
  const changed = changedFiles(root, base);
  const targets = changed.filter((f) => inScope(f, cfg) && existsSync(join(root, f)));
  const files: FileCheck[] = targets.map((file) => {
    let before = "";
    try {
      before = git(root, ["show", `${base}:${file}`]);
    } catch {
      // 새 파일
    }
    return { file, base: before ? lintSource(file, before, cfg) : [], head: lintSource(file, readFileSync(join(root, file), "utf8"), cfg) };
  });
  const repo = lintPaths(cfg.include, root, cfg);
  const count = (vs: { severity: string }[], s: string) => vs.filter((v) => v.severity === s).length;
  const result = evaluateLint({
    files,
    skipped: changed.length - targets.length,
    repo: {
      errors: count(repo.violations, "error"),
      warnings: count(repo.violations, "warn"),
      changedBaseErrors: files.reduce((n, f) => n + count(f.base, "error"), 0),
      changedBaseWarnings: files.reduce((n, f) => n + count(f.base, "warn"), 0),
      changedHeadErrors: files.reduce((n, f) => n + count(f.head, "error"), 0),
      changedHeadWarnings: files.reduce((n, f) => n + count(f.head, "warn"), 0),
    },
  });
  return { ...result, base };
}
