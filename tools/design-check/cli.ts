#!/usr/bin/env node
// pnpm design-check [lint|visual|report|all] [--base 기준] [--out 폴더] [--no-build] [--no-visual] [--update-baseline] [--soft] [--run-url 주소]
//   all(기본): 바뀐 파일 검사 + 시각 회귀 + 요약. 위반이 새로 늘었거나 화면이 달라졌으면 종료 코드 1.
//   lint, visual: 한쪽만 돌리고 결과를 <out>/lint.json, <out>/visual.json 에 써요. GitHub Action 이 단계별로 써요.
//   report: 두 결과를 합쳐 <out>/comment.md 를 만들고 판정해요. --soft 면 실패해도 0 으로 끝내고 GITHUB_OUTPUT 에 result 를 적어요.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { brokenNote } from "../ds-lint/types.ts";
import { nothingChecked, renderComment, type LintResult, type VisualResult } from "./check.ts";
import { runLint } from "./lint.ts";
import { build, runVisual } from "./visual.ts";

const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith("--") && ["lint", "visual", "report", "all"].includes(a)) ?? "all";
const flag = (n: string) => args.includes(n);
const valueOf = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const root = resolve(process.cwd());
const out = valueOf("--out") ?? ".design-check";
mkdirSync(join(root, out), { recursive: true });
const read = <T>(f: string): T | null => (existsSync(join(root, out, f)) ? (JSON.parse(readFileSync(join(root, out, f), "utf8")) as T) : null);

if (mode === "lint" || mode === "all") {
  const r = runLint(root, valueOf("--base"));
  writeFileSync(join(root, out, "lint.json"), JSON.stringify(r, null, 2));
  console.log(!nothingChecked(r) || r.added.length ? `바뀐 파일 검사: ${r.files.length}개, 새 위반 ${r.added.length}건, 점수 ${r.score.base} -> ${r.score.head}` : "바뀐 파일 검사: 검사한 파일 없음");
  if (r.broken.length) console.log(brokenNote(r.broken));
}

if (mode === "visual" || (mode === "all" && !flag("--no-visual"))) {
  if (!flag("--no-build")) build(root);
  const v = await runVisual(root, out, { updateBaseline: flag("--update-baseline") });
  const n = (s: string) => v.shots.filter((x) => x.status === s).length;
  console.log(`시각 회귀(${v.platform}): 같음 ${n("same")}, 달라짐 ${n("changed") + n("size")}, 기준 없음 ${n("new")}`);
}

if (mode === "report" || mode === "all") {
  const lint = read<LintResult>("lint.json");
  const visual = read<VisualResult>("visual.json");
  const md = renderComment(lint, visual, { runUrl: valueOf("--run-url") });
  writeFileSync(join(root, out, "comment.md"), md);
  const failed = !!lint?.failed || !!visual?.failed;
  console.log(`\n${md}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  const none = !!lint && nothingChecked(lint) && (lint.outside.length > 0 || !visual?.shots.length);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `result=${failed ? "fail" : none ? "skipped" : "pass"}\n`);
  if (failed && !flag("--soft")) process.exit(1);
}
