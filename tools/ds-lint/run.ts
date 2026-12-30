#!/usr/bin/env node
// 검사한 파일이 0개면 통과가 아니라서 종료 코드 2 로 끝나요.
// pnpm ds-lint [경로...] [--fix] [--json] [--no-ignore] [--rule id] [--root 폴더] [--config 파일] [--suppressed]
//   --root: 다른 폴더(앱)를 검사해요. 경로와 설정 안의 경로가 그 폴더 기준이에요.
//   --config: 앱 레포 밖에 둔 설정 파일을 써요. --suppressed: 주석 예외로 건너뛴 위반도 세요.
import { resolve } from "node:path";
import { fixLabel, fixPaths, lintExtensions, lintPaths, loadConfig, outsideInclude, summarize, type Violation } from "./lint.ts";
import { brokenNote, outsideNote, unreadNote } from "./types.ts";

/** 명령줄 인자(경로, 옵션)를 받아 검사하고 종료 코드를 돌려 준다. CLI 와 fettle lint 가 같이 써요 */
export function runLintCli(args: string[]): number {
  const flag = (n: string) => args.includes(n);
  const valueOf = (n: string) => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const skip = new Set<number>();
  args.forEach((a, i) => {
    if (a === "--rule" || a === "--root" || a === "--config") skip.add(i + 1);
  });
  const paths = args.filter((a, i) => !a.startsWith("--") && !skip.has(i));
  const root = resolve(valueOf("--root") ?? process.cwd());
  const cfg = { ...loadConfig(root, valueOf("--config")), ...(flag("--suppressed") ? { reportSuppressed: true } : {}) };
  const targets = paths.length ? paths : cfg.include;
  const only = valueOf("--rule");
  const filter = (vs: Violation[]) => (only ? vs.filter((v) => v.ruleId === only) : vs);

  const asJson = (v: Violation) => ({ file: v.file, line: v.line, col: v.col, rule: v.ruleId, severity: v.severity, message: v.message, how: v.how, fixable: !!v.fix, ...(v.suppressed ? { suppressed: true } : {}), ...(v.snippet ? { snippet: v.snippet } : {}) });

  function printText(vs: Violation[]) {
    let cur = "";
    for (const v of vs) {
      if (v.file !== cur) {
        cur = v.file;
        console.log(`\n${v.file}`);
      }
      const tag = v.severity === "error" ? "error" : "warn ";
      console.log(`  ${String(v.line).padStart(4)}:${String(v.col).padEnd(3)} ${tag}  ${v.ruleId.padEnd(18)} ${v.message}`);
      console.log(`  ${" ".repeat(9)}  -> ${v.how}${fixLabel(v) ? `  ${fixLabel(v)}` : ""}`);
    }
  }

  const baseline = cfg.baseline;
  const baselineText = () => {
    if (!baseline) return;
    console.log(baseline.line);
    if (baseline.help) console.log(baseline.help);
  };

  const nothing = `검사한 파일이 없어요. 찾은 곳: ${targets.join(", ")} / 읽는 확장자: ${lintExtensions(cfg).join(" ")}`;
  // 경로를 직접 고른 실행에는 범위 밖 안내를 붙이지 않아요
  const outside = paths.length ? [] : outsideInclude(root, cfg);
  const skippedNote = (r: { unread: string[]; broken: string[] }) => {
    if (r.broken.length) console.log(brokenNote(r.broken));
    if (outside.length) console.log(outsideNote(outside));
    if (r.unread.length) console.log(unreadNote(r.unread));
  };

  if (flag("--fix")) {
    const r = fixPaths(targets, root, cfg, { noIgnore: flag("--no-ignore") });
    const rem = filter(r.remaining);
    const s = summarize(rem);
    if (flag("--json")) {
      console.log(JSON.stringify({ baseline, files: r.files, unread: r.unread, broken: r.broken, outside, fixed: r.applied.length, applied: r.applied.map(asJson), summary: s, violations: rem.map(asJson) }, null, 2));
    } else if (r.files === 0) {
      baselineText();
      if (!r.broken.length) console.log(nothing);
      skippedNote(r);
    } else {
      baselineText();
      console.log(`자동 수정 ${r.applied.length}건을 적용했어요.`);
      for (const a of r.applied) console.log(`  ${a.file}:${a.line}  ${a.ruleId}  ${a.how}`);
      if (rem.length) {
        console.log(`\n직접 고쳐야 하는 위반 ${rem.length}건이 남았어요.`);
        printText(rem);
      } else console.log(r.broken.length ? `검사한 파일 ${r.files}개에는 남은 위반이 없어요.` : "남은 위반이 없어요.");
      skippedNote(r);
    }
    return rem.length || r.broken.length ? 1 : r.files === 0 ? 2 : 0;
  }

  const r = lintPaths(targets, root, cfg, { noIgnore: flag("--no-ignore") });
  const vs = filter(r.violations);
  const s = summarize(vs);
  if (flag("--json")) {
    console.log(JSON.stringify({ baseline, files: r.files, unread: r.unread, broken: r.broken, outside, summary: s, violations: vs.map(asJson) }, null, 2));
  } else {
    baselineText();
    printText(vs.filter((v) => !v.suppressed));
    if (r.files === 0) {
      if (!r.broken.length) console.log(nothing);
    } else console.log(s.violations ? `\n위반 ${s.violations}건 (오류 ${s.errors}, 경고 ${s.warnings}), 자동 수정 가능 ${s.fixable}건 · 검사한 파일 ${r.files}개` : r.broken.length ? `검사한 파일 ${r.files}개에는 위반이 없어요.` : `위반 없음 · 검사한 파일 ${r.files}개`);
    skippedNote(r);
  }
  return s.violations || r.broken.length ? 1 : r.files === 0 ? 2 : 0;
}
