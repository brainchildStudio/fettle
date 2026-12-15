// PR 검사: 바뀐 파일만 검사해 요약을 쓴다. GitHub Action(action/action.yml)과 로컬이 같이 써요.
// 입력은 Action 의 inputs 가 환경변수(INPUT_*)로 들어오는 것을 읽고, 플래그가 있으면 플래그가 먼저예요.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { renderComment } from "../../../tools/design-check/check.ts";
import { runLint } from "../../../tools/design-check/lint.ts";
import { CLI } from "./brand.ts";

export interface CheckInputs {
  root: string;
  /** 비교할 기준. 없으면 origin/main, main 순으로 찾아요 */
  base?: string;
  /** 댓글 글을 만들지 */
  comment: boolean;
  /** 새 위반이 있으면 실패로 끝낼지 */
  failOnNew: boolean;
  /** 댓글 글을 쓸 파일 */
  commentFile: string;
}

const truthy = (v: string | undefined, fallback: boolean) => (v === undefined || v === "" ? fallback : !/^(false|0|no|off)$/i.test(v.trim()));

/** args: 명령줄 인자(--base, --no-comment, --soft, --root), env: 환경변수 */
export function parseCheckInputs(args: string[], env: NodeJS.ProcessEnv, cwd: string): CheckInputs {
  const valueOf = (n: string) => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const baseRef = valueOf("--base") || env.INPUT_BASE || (env.GITHUB_BASE_REF ? `origin/${env.GITHUB_BASE_REF}` : undefined);
  const root = resolve(cwd, valueOf("--root") || env.INPUT_WORKING_DIRECTORY || ".");
  return {
    root,
    base: baseRef || undefined,
    comment: args.includes("--no-comment") ? false : truthy(env.INPUT_COMMENT, true),
    failOnNew: args.includes("--soft") ? false : truthy(env.INPUT_FAIL_ON_NEW, true),
    commentFile: resolve(root, valueOf("--comment-file") || env.INPUT_COMMENT_FILE || join(env.RUNNER_TEMP || tmpdir(), `${CLI}-comment.md`)),
  };
}

/** 기준을 못 찾으면 origin/ 을 뗀 이름, 그다음 기본 후보(origin/main, main)로 물러나요. 원격이 없는 체크아웃에서도 돌게 하려고요 */
function lintWithFallback(input: CheckInputs) {
  const tries = [...new Set([input.base, input.base?.replace(/^origin\//, ""), undefined])];
  let last: unknown;
  for (const base of tries) {
    try {
      return runLint(input.root, base);
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

export function runCheck(args: string[], env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd()): number {
  const input = parseCheckInputs(args, env, cwd);
  const lint = lintWithFallback(input);
  console.log(`${CLI}: 바뀐 파일 ${lint.files.length}개 검사, 새 위반 ${lint.added.length}건, 점수 ${lint.score.base} -> ${lint.score.head} (기준 ${lint.base.slice(0, 7)})`);
  const md = renderComment(lint, null, { fixCommand: `${CLI} lint --fix` });
  if (input.comment) {
    mkdirSync(dirname(input.commentFile), { recursive: true });
    writeFileSync(input.commentFile, md);
  }
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, md);
  if (env.GITHUB_OUTPUT) {
    const out = [`result=${lint.failed ? "fail" : "pass"}`, `added=${lint.added.length}`, ...(input.comment ? [`comment-file=${input.commentFile}`] : [])];
    appendFileSync(env.GITHUB_OUTPUT, out.join("\n") + "\n");
  }
  if (!env.GITHUB_STEP_SUMMARY) console.log(`\n${md}`);
  return lint.failed && input.failOnNew ? 1 : 0;
}
