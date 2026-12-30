// 바뀐 파일에 ds-lint 를 돌려 기준(PR 이 갈라진 지점)과 견준다. git 에서 기준 파일을 꺼내요.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { inInclude, isSyntaxError, lintExtensions, lintPaths, lintText, loadConfig, matchesAny, outsideInclude, type LintConfig } from "../ds-lint/lint.ts";
import { UNREAD_EXTENSIONS, type Violation } from "../ds-lint/types.ts";
import { evaluateLint, type FileCheck, type LintResult } from "./check.ts";

const git = (root: string, args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

/** 비교할 기준을 못 찾은 경우. 부르는 쪽은 이 오류에서만 다른 기준으로 물러나요 */
export class BaseNotFound extends Error {}

/** 기준 커밋. 이름을 주면 그 이름과 HEAD 의 공통 조상, 안 주면 기본 브랜치(main, master)와의 공통 조상. 원격이 먼저예요 */
export function resolveBase(root: string, ref?: string): string {
  const candidates = ref ? [ref] : ["origin/main", "origin/master", "main", "master"];
  for (const c of candidates) {
    try {
      return git(root, ["merge-base", c, "HEAD"]).trim();
    } catch {
      // 다음 후보
    }
  }
  throw new BaseNotFound(`기준 커밋을 못 찾았어요 (${candidates.join(", ")}). git 저장소인지 확인하고, 기본 브랜치가 다르면 --base 로 알려 주세요.`);
}

/** 기준과 달라진 파일: 커밋한 것, 아직 커밋 안 한 것, 새로 만든 것. 경로는 root 기준이고 그 밖은 빼요.
 * -z 로 받아야 한글이나 따옴표가 든 경로가 그대로 와요 */
export function changedFiles(root: string, base: string): string[] {
  const tracked = git(root, ["diff", "--name-only", "--relative", "-z", "--diff-filter=ACMR", base]).split("\0");
  const fresh = git(root, ["ls-files", "-z", "--others", "--exclude-standard"]).split("\0");
  return [...new Set([...tracked, ...fresh].filter(Boolean))].sort();
}

const ignored = (file: string, cfg: LintConfig) => matchesAny(file, cfg.ignore) || matchesAny(file, cfg.hookIgnore);

export function inScope(file: string, cfg: LintConfig): boolean {
  if (!lintExtensions(cfg).includes(extname(file))) return false;
  if (!inInclude(file, cfg.include)) return false;
  return !ignored(file, cfg);
}

export function runLint(root: string, baseRef?: string): LintResult & { base: string } {
  const base = resolveBase(root, baseRef);
  const cfg = loadConfig(root);
  const changed = changedFiles(root, base);
  const targets = changed.filter((f) => inScope(f, cfg) && existsSync(join(root, f)));
  // 구문 오류 파일은 null. 그 파일만 빼고 나머지를 계속 검사해요
  const check = (file: string, text: string): Violation[] | null => {
    try {
      return lintText(file, text, cfg);
    } catch (e) {
      if (!isSyntaxError(e)) throw e;
      return null;
    }
  };
  const files: FileCheck[] = [];
  const broken: string[] = [];
  for (const file of targets) {
    const head = check(file, readFileSync(join(root, file), "utf8"));
    if (!head) {
      broken.push(file);
      continue;
    }
    let before = "";
    try {
      // show 는 [ ] 를 글롭으로 읽어서 blob 을 바로 꺼내요. ./ 는 저장소 루트가 아니라 root 기준이라는 뜻이에요
      before = git(root, ["cat-file", "blob", `${base}:./${file}`]);
    } catch {
      // 새 파일
    }
    files.push({ file, base: (before && check(file, before)) || [], head });
  }
  const repo = lintPaths(cfg.include, root, cfg);
  const count = (vs: { severity: string }[], s: string) => vs.filter((v) => v.severity === s).length;
  const result = evaluateLint({
    files,
    skipped: changed.length - targets.length,
    broken,
    outside: outsideInclude(root, cfg, changed.filter((f) => existsSync(join(root, f)))),
    // 읽지 못하는 화면 파일은 검사 범위 밖에 있어도 바뀌었으면 알려요
    unread: changed.filter((f) => UNREAD_EXTENSIONS.includes(extname(f)) && !ignored(f, cfg) && existsSync(join(root, f))),
    baseline: cfg.baseline?.line,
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
