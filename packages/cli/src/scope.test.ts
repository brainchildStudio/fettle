// 설정 없는 프로젝트에서 lint, check, 훅이 같은 범위를 보는지, 검사한 파일이 없으면 통과라고 하지 않는지
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderComment, evaluateLint } from "../../../tools/design-check/check.ts";
import { resolveBase } from "../../../tools/design-check/lint.ts";
import { lintPaths, loadConfig } from "../../../tools/ds-lint/lint.ts";
import { runLintCli } from "../../../tools/ds-lint/run.ts";
import { runCheck } from "./check.ts";
import { runHook } from "./hook.ts";
import { project, TOKENS } from "./helpers.test-util.ts";

const BAD = 'export default function P() { return <p style={{ color: "#999999" }}>x</p>; }\n';
const UI = { "app/page.tsx": BAD, "components/Old.jsx": BAD, "pages/legacy.jsx": BAD, "components/note.html": '<p style="color: #999999">x</p>\n', "src/a.tsx": BAD };
const BASE = { "package.json": '{"name":"next-demo"}', "app/globals.css": TOKENS, "lib/tokens/colors.ts": 'export const c = { brand: "#ff0000" };\n' };

const git = (root: string, ...args: string[]) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: root, stdio: "ignore" });
const add = (root: string, files: Record<string, string>) => {
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
};
const repo = (branch: string) => {
  const root = project(BASE);
  git(root, "init", "-q", "-b", branch);
  git(root, "add", "-A");
  git(root, "commit", "-qm", "base");
  git(root, "checkout", "-qb", "work");
  return root;
};
const hook = (root: string, file: string) => runHook(JSON.stringify({ session_id: "scope", cwd: root, tool_input: { file_path: join(root, file) } }), { CLAUDE_PROJECT_DIR: root });
const output = () => {
  const lines: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a) => void lines.push(a.join(" ")));
  vi.spyOn(console, "error").mockImplementation((...a) => void lines.push(a.join(" ")));
  return () => lines.join("\n");
};
afterEach(() => vi.restoreAllMocks());

describe("설정 없는 프로젝트의 검사 범위", () => {
  it("lint, check, 훅이 같은 위반 수를 내요", () => {
    const root = repo("main");
    add(root, UI);
    const cfg = loadConfig(root);
    expect(lintPaths(cfg.include, root, cfg).violations).toHaveLength(5);
    expect(Object.keys(UI).map((f) => hook(root, f).code)).toEqual([2, 2, 2, 2, 2]);
    const out = output();
    expect(runCheck(["--no-comment"], {}, root)).toBe(1);
    expect(out()).toContain("새 위반 5건");
  });

  it("토큰을 정의하는 파일은 위반으로 잡지 않아요", () => {
    const root = project(BASE);
    expect(hook(root, "app/globals.css").code).toBe(0);
    expect(hook(root, "lib/tokens/colors.ts").code).toBe(0);
  });

  it("꺼진 검사를 기준 줄에 적어요", () => {
    expect(loadConfig(project(BASE)).baseline?.line).toContain("글자(글자 크기 단계 없음)");
  });

  it("읽지 못하는 .vue 는 검사하지 않았다고 알려요", () => {
    const root = project({ ...BASE, "components/W.vue": "<template></template>\n" });
    const cfg = loadConfig(root);
    expect(lintPaths(cfg.include, root, cfg).unread).toEqual(["components/W.vue"]);
    expect(hook(root, "components/W.vue").stdout).toContain("검사하지 않은 파일 1개");
    expect(hook(root, "components/W.vue").stdout).toBe("");
  });
});

describe("검사한 파일이 없을 때", () => {
  it("lint 는 통과라고 하지 않고 종료 코드 2 예요", () => {
    const root = project({ "package.json": "{}", "src/readme.txt": "x" });
    for (const args of [[], ["--fix"]]) {
      const out = output();
      expect(runLintCli([...args, "--root", root])).toBe(2);
      expect(out()).toContain("검사한 파일이 없어요");
      expect(out()).not.toMatch(/위반 없음|남은 위반이 없어요/);
      vi.restoreAllMocks();
    }
  });

  it("check 는 점수와 통과를 내지 않고 result=skipped 예요", () => {
    const root = repo("main");
    add(root, { "README.md": "# x" });
    const gh = join(project({}), "out");
    const out = output();
    expect(runCheck(["--no-comment"], { GITHUB_OUTPUT: gh }, root)).toBe(0);
    expect(out()).toContain("검사한 파일 없음");
    expect(out()).not.toMatch(/통과|점/);
    expect(execFileSync("cat", [gh], { encoding: "utf8" })).toContain("result=skipped");
  });

  it("댓글에도 통과와 점수가 없어요", () => {
    const zero = { errors: 0, warnings: 0, changedBaseErrors: 0, changedBaseWarnings: 0, changedHeadErrors: 0, changedHeadWarnings: 0 };
    const md = renderComment(evaluateLint({ files: [], skipped: 2, repo: zero }), null);
    expect(md).not.toMatch(/통과|점수/);
  });
});

describe("기준 브랜치", () => {
  it("master 만 있어도 찾아요", () => {
    expect(resolveBase(repo("master"))).toMatch(/^[0-9a-f]{40}$/);
  });
  it("git 저장소가 아니면 오류 추적 없이 안내해요", () => {
    const out = output();
    expect(runCheck(["--no-comment"], {}, project(BASE))).toBe(2);
    expect(out()).toContain("git 저장소인지 확인");
    expect(out()).not.toContain("at resolveBase");
  });
});
