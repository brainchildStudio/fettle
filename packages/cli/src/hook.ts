// PostToolUse(Write|Edit) 훅. 방금 바뀐 파일 하나만 검사해 위반을 Claude 에게 돌려 준다.
// 막는 훅이 아니다. 이미 쓴 뒤라서 되돌릴 수 없고, 종료 코드 2 와 stderr 는 Claude 에게 보여 줘서 스스로 고치게 하는 용도다.
// 깨끗하면 아무것도 출력하지 않고 0 으로 끝난다. 단 프로젝트에서 토큰을 못 찾았거나 읽지 못하는 화면 파일(.vue 등)이면 세션당 한 번 컨텍스트에 알린다(막지 않아요).
// 위반 메시지 둘째 줄은 어느 토큰 파일을 기준으로 검사했는지다. 검사기는 플러그인 안에 묶여 있어서 대상 프로젝트에 tools/ds-lint 가 없어도 돼요.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative, resolve, sep } from "node:path";
import { fixLabel, lintExtensions, lintPaths, loadConfig, matchesAny, scopedConfig } from "../../../tools/ds-lint/lint.ts";
import { brokenNote, LINT_EXTENSIONS, UNREAD_EXTENSIONS, unreadNote } from "../../../tools/ds-lint/types.ts";
import { CLI } from "./brand.ts";

const MAX_LINES = 12;

export interface HookResult {
  code: 0 | 2;
  stdout: string;
  stderr: string;
}

/** raw: 훅이 표준입력으로 받은 JSON 글. env, cwd: 프로세스의 환경과 현재 폴더(시험에서 바꿔 끼우려고 받아요) */
export function runHook(raw: string, env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd()): HookResult {
  const done = (code: 0 | 2, stdout = "", stderr = ""): HookResult => ({ code, stdout, stderr });
  let input: { cwd?: string; session_id?: string; tool_input?: { file_path?: unknown } };
  try {
    input = JSON.parse(raw);
  } catch {
    return done(0);
  }
  const root = env.CLAUDE_PROJECT_DIR || input?.cwd || cwd;
  const target = input?.tool_input?.file_path;
  if (typeof target !== "string" || !target) return done(0);

  const abs = resolve(root, target);
  const rel = relative(root, abs).split(sep).join("/");
  const ext = extname(rel);
  // 화면 파일이 아니면 설정과 토큰을 읽기 전에 지나가요(.js 는 설정의 extensions 에 적은 프로젝트만 검사해요)
  if (rel.startsWith("..") || ![...LINT_EXTENSIONS, ...UNREAD_EXTENSIONS, ".js", ".mjs"].includes(ext) || !existsSync(abs)) return done(0);

  let cfg;
  try {
    cfg = loadConfig(root);
  } catch (e) {
    return done(2, "", `${CLI} 설정을 읽지 못했어요: ${(e as Error).message}\n`);
  }
  if (matchesAny(rel, cfg.hookIgnore)) return done(0);

  // 같은 안내는 세션당 한 번만
  const firstTime = (kind: string) => {
    const marker = join(tmpdir(), `${CLI}-${kind}-${createHash("sha1").update(`${input.session_id ?? ""}|${root}`).digest("hex").slice(0, 16)}`);
    if (existsSync(marker)) return false;
    try {
      writeFileSync(marker, "1");
    } catch {
      return false;
    }
    return true;
  };
  const note = (additionalContext: string) => done(0, JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext } }));

  if (UNREAD_EXTENSIONS.includes(ext)) return !matchesAny(rel, cfg.ignore) && firstTime("unread") ? note(`${CLI}: ${unreadNote([rel])}`) : done(0);
  if (!lintExtensions(cfg).includes(ext)) return done(0);

  let report;
  try {
    report = lintPaths([rel], root, cfg);
  } catch (e) {
    return done(0, "", `${CLI} 를 실행하지 못했어요: ${String((e as Error).message).slice(0, 300)}\n`);
  }
  if (report.broken.length) return note(`${CLI}: ${brokenNote(report.broken)}`);
  const found = report.violations;
  const baseline = scopedConfig(rel, cfg, readFileSync(abs, "utf8")).baseline;

  // 기준을 못 찾았다는 안내는 세션당 한 번만
  const helpOnce = () => (baseline?.kind === "none" && baseline.help && firstTime("baseline") ? baseline.help : "");

  if (found.length === 0) {
    const help = helpOnce();
    return help && baseline ? note(`${CLI} ${baseline.line}\n${help}`) : done(0);
  }

  const fixable = found.filter((v) => v.fix).length;
  const lines = found.slice(0, MAX_LINES).map((v) => `- ${v.file}:${v.line} ${v.ruleId} ${v.message} -> ${v.how}${fixLabel(v) ? ` ${fixLabel(v)}` : ""}`);
  const more = found.length > MAX_LINES ? `\n- 그 밖에 ${found.length - MAX_LINES}건 더 있어요. \`${CLI} lint ${rel}\` 로 전체를 봐요.` : "";
  const help = helpOnce();
  return done(
    2,
    "",
    `${CLI}: ${rel} 에 규칙 위반 ${found.length}건이 있어요 (자동 수정 ${fixable}건).${baseline ? `\n${baseline.line}` : ""}${help ? `\n${help}` : ""}\n${lines.join("\n")}${more}\n` +
      `자동 수정은 \`${CLI} lint --fix ${rel}\` 로 해요. 나머지는 안내대로 고치고, 위반이 0건이 될 때까지 다시 확인해요.\n`,
  );
}
