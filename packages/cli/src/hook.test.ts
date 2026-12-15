import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runHook } from "./hook.ts";
import { APP, project } from "./helpers.test-util.ts";

const payload = (root: string, file: string) => JSON.stringify({ session_id: "s1", cwd: root, hook_event_name: "PostToolUse", tool_name: "Write", tool_input: { file_path: join(root, file) } });

describe("플러그인 훅", () => {
  it("위반이 있으면 종료 코드 2 와 기준, 고치는 법을 돌려 줘요", () => {
    const root = project({ ...APP, "src/App.tsx": 'export const A = () => <p style={{ color: "#999999", fontSize: 13 }}>x</p>;\n' });
    const r = runHook(payload(root, "src/App.tsx"), { CLAUDE_PROJECT_DIR: root });
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("fettle: src/App.tsx");
    expect(r.stderr).toContain("기준: src/index.css");
    expect(r.stderr).toContain("var(--");
    expect(r.stderr).toContain("fettle lint --fix src/App.tsx");
  });

  it("자동으로 고치는 것과 제안만 하는 것을 구분해 적어요", () => {
    const root = project({ ...APP, "src/App.tsx": 'export const A = () => <p style={{ color: "#707070", background: "#7c7c7c" }}>x</p>;\n' });
    const r = runHook(payload(root, "src/App.tsx"), { CLAUDE_PROJECT_DIR: root });
    expect(r.stderr).toContain("[자동 수정]");
    expect(r.stderr).toContain("[제안만]");
  });

  it("깨끗하면 0 이고 아무것도 출력하지 않아요", () => {
    const root = project({ ...APP, "src/App.tsx": 'export const A = () => <p style={{ color: "var(--fg)" }}>x</p>;\n' });
    const r = runHook(payload(root, "src/App.tsx"), { CLAUDE_PROJECT_DIR: root });
    expect(r).toEqual({ code: 0, stdout: "", stderr: "" });
  });

  it("대상 프로젝트에 tools/ds-lint 가 없어도 돌아요", () => {
    const root = project(APP);
    expect(existsSync(join(root, "tools/ds-lint"))).toBe(false);
    expect(runHook(payload(root, "src/App.tsx"), { CLAUDE_PROJECT_DIR: root }).code).toBe(2);
  });

  it("검사 대상이 아닌 파일, 없는 파일, 깨진 입력은 조용히 0", () => {
    const root = project({ ...APP, "README.md": "# x" });
    expect(runHook(payload(root, "README.md"), { CLAUDE_PROJECT_DIR: root }).code).toBe(0);
    expect(runHook(payload(root, "src/none.tsx"), { CLAUDE_PROJECT_DIR: root }).code).toBe(0);
    expect(runHook("not json", { CLAUDE_PROJECT_DIR: root }).code).toBe(0);
    expect(runHook("{}", { CLAUDE_PROJECT_DIR: root }).code).toBe(0);
  });

  it("토큰이 없는 프로젝트는 세션당 한 번만 안내하고 막지 않아요", () => {
    const root = project({ "package.json": "{}", "src/App.tsx": "export const A = () => <p>x</p>;\n" });
    const env = { CLAUDE_PROJECT_DIR: root };
    const first = runHook(payload(root, "src/App.tsx"), env);
    expect(first.code).toBe(0);
    expect(first.stdout).toContain("additionalContext");
    expect(runHook(payload(root, "src/App.tsx"), env).stdout).toBe("");
  });
});
