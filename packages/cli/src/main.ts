// fettle <init|import|lint|hook|check>. 플러그인 훅, Claude 의 Bash 도구, GitHub Action 이 모두 이 파일 하나로 들어와요.
import { readFileSync } from "node:fs";
import { runLintCli } from "../../../tools/ds-lint/run.ts";
import { BRAND, CLI } from "./brand.ts";
import { runCheck } from "./check.ts";
import { runHook } from "./hook.ts";
import { parseImportArgs, runImport } from "./import.ts";
import { runInit } from "./init.ts";

const HELP = `${BRAND.display} ${BRAND.version}: ${BRAND.description}

사용법
  ${CLI} init [폴더] [--dry-run]   토큰을 찾아 설정 파일, DESIGN.md, llms.txt 를 만들어요 (있는 파일은 건드리지 않아요)
  ${CLI} import <id> [--dry-run] [--force] [--css 경로] [--from 파일]   oh-my-design 의 DESIGN.md 를 받아 토큰 CSS 와 설정을 만들어요
  ${CLI} import --sync   DESIGN.md 에서 토큰 CSS 와 설정만 다시 만들어요 (네트워크 없음)
  ${CLI} lint [경로...] [--fix] [--json] [--root 폴더]   규칙 검사와 자동 수정
  ${CLI} check [--base 기준] [--soft] [--no-comment]   바뀐 파일만 검사해 PR 요약을 만들어요
  ${CLI} hook   Claude Code 의 PostToolUse 훅이 쓰는 입구예요 (표준입력으로 JSON)
`;

function init(args: string[]): number {
  if (args.includes("--app")) {
    console.error(`${CLI} init --app 은 아직 구현하지 않았어요. 새 앱 뼈대 만들기는 다음 단계에서 붙여요.\n지금은 기존 프로젝트 폴더에서 \`${CLI} init\` 으로 토큰 기준과 문서를 만들어요.`);
    return 1;
  }
  const dir = args.find((a) => !a.startsWith("--")) ?? ".";
  const dryRun = args.includes("--dry-run");
  const r = runInit(dir, { dryRun });
  console.log(r.baseline);
  if (r.warnings.length) console.log(`\n${"=".repeat(60)}\n${r.warnings.join("\n")}\n${"=".repeat(60)}\n`);
  for (const f of r.created) console.log(`${dryRun ? "만들 파일" : "만들었어요"}: ${f}`);
  for (const f of r.skipped) console.log(`건너뜀(이미 있어요): ${f}`);
  for (const n of r.notes) console.log(n);
  if (r.created.length === 0 && r.skipped.length === 0) return 1;
  if (!dryRun && r.created.length) console.log(`\n다음: \`${CLI} lint\` 로 지금 위반이 얼마나 있는지 확인해요.`);
  return 0;
}

async function importCmd(args: string[]): Promise<number> {
  const parsed = parseImportArgs(args);
  if ("error" in parsed) {
    console.error(parsed.error);
    return 1;
  }
  const r = await runImport(".", parsed.opts);
  for (const l of r.lines) (r.code === 0 ? console.log : console.error)(l);
  return r.code;
}

const [cmd, ...rest] = process.argv.slice(2);
switch (cmd) {
  case "init":
    process.exitCode = init(rest);
    break;
  case "import":
    process.exitCode = await importCmd(rest);
    break;
  case "lint":
    process.exitCode = runLintCli(rest);
    break;
  case "check":
    process.exitCode = runCheck(rest);
    break;
  case "hook": {
    let raw = "";
    try {
      raw = readFileSync(0, "utf8");
    } catch {
      // 표준입력이 없으면 빈 입력으로 봐요
    }
    const r = runHook(raw);
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    process.exitCode = r.code;
    break;
  }
  case "--version":
  case "-v":
    console.log(BRAND.version);
    break;
  default:
    (cmd && cmd !== "--help" && cmd !== "-h" ? console.error : console.log)(HELP);
    process.exitCode = cmd && cmd !== "--help" && cmd !== "-h" ? 1 : 0;
}
