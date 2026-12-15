#!/usr/bin/env node
// PostToolUse(Edit|Write) 훅. 방금 바뀐 파일 하나만 ds-lint 로 검사해 위반을 Claude 에게 돌려 준다.
// 막는 훅이 아니다. 이미 쓴 뒤라서 되돌릴 수 없고, 종료 코드 2 와 stderr 는 Claude 에게 보여 줘서 스스로 고치게 하는 용도다.
// 깨끗하면 아무것도 출력하지 않고 0 으로 끝난다. 단 프로젝트에서 토큰을 못 찾았으면 세션당 한 번 그 안내를 컨텍스트에 넣는다(막지 않아요).
// 위반 메시지 둘째 줄은 어느 토큰 파일을 기준으로 검사했는지다.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const MAX_LINES = 12;
async function readStdin() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  return raw;
}

// ** 는 폴더 여러 겹, * 는 한 칸
const globToRe = (g) =>
  new RegExp(
    "^" +
      g
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*\//g, "\u0001")
        .replace(/\*\*/g, "\u0002")
        .replace(/\*/g, "[^/]*")
        .replace(/\u0001/g, "(?:.*/)?")
        .replace(/\u0002/g, ".*") +
      "$",
  );

let input;
try {
  input = JSON.parse(await readStdin());
} catch {
  process.exit(0);
}

const root = process.env.CLAUDE_PROJECT_DIR || input?.cwd || process.cwd();
// 옛 이름(.harness/)으로 깐 프로젝트도 계속 읽어요. 새 이름(.fettle/)이 먼저예요.
const DIR = !existsSync(resolve(root, ".fettle/ds-lint.mjs")) && existsSync(resolve(root, ".harness/ds-lint.mjs")) ? ".harness" : ".fettle";
const CLI = `${DIR}/ds-lint.mjs`;
const CONFIG = `${DIR}/ds-lint.config.json`;
const target = input?.tool_input?.file_path;
if (typeof target !== "string" || !target) process.exit(0);

const abs = resolve(root, target);
const rel = relative(root, abs).split("\\").join("/");
if (rel.startsWith("..") || !/\.(tsx?|css)$/.test(rel) || !existsSync(abs) || !existsSync(resolve(root, CLI))) process.exit(0);

let hookIgnore = [];
try {
  hookIgnore = JSON.parse(readFileSync(resolve(root, CONFIG), "utf8")).hookIgnore ?? [];
} catch {}
if (hookIgnore.some((g) => globToRe(g).test(rel))) process.exit(0);

const run = spawnSync(process.execPath, [CLI, "--json", rel], { cwd: root, encoding: "utf8" });
let report;
try {
  report = JSON.parse(run.stdout);
} catch {
  process.stderr.write(`ds-lint 를 실행하지 못했어요: ${(run.stderr || run.stdout || "").slice(0, 300)}\n`);
  process.exit(0);
}

const found = report.violations ?? [];
const baseline = report.baseline;

// 기준을 못 찾았다는 안내는 세션당 한 번만
const helpOnce = () => {
  if (baseline?.kind !== "none" || !baseline.help) return "";
  const marker = join(tmpdir(), `ds-lint-baseline-${createHash("sha1").update(`${input.session_id ?? ""}|${root}`).digest("hex").slice(0, 16)}`);
  if (existsSync(marker)) return "";
  try {
    writeFileSync(marker, "1");
  } catch {
    return "";
  }
  return baseline.help;
};

if (found.length === 0) {
  const help = helpOnce();
  if (help) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: `ds-lint ${baseline.line}\n${help}` } }));
  process.exit(0);
}

const fixable = found.filter((v) => v.fixable).length;
const lines = found.slice(0, MAX_LINES).map((v) => `- ${v.file}:${v.line} ${v.rule} ${v.message} -> ${v.how}${v.fixable ? " [자동 수정]" : ""}`);
const more = found.length > MAX_LINES ? `\n- 그 밖에 ${found.length - MAX_LINES}건 더 있어요. \`node ${CLI} ${rel}\` 로 전체를 봐요.` : "";
process.stderr.write(
  `ds-lint: ${rel} 에 규칙 위반 ${found.length}건이 있어요 (자동 수정 ${fixable}건).${baseline ? `\n${baseline.line}` : ""}${helpOnce() ? `\n${baseline.help}` : ""}\n${lines.join("\n")}${more}\n` +
    `자동 수정은 \`node ${CLI} --fix ${rel}\` 로 해요. 나머지는 안내대로 고치고, 위반이 0건이 될 때까지 다시 확인해요.\n`,
);
process.exit(2);
