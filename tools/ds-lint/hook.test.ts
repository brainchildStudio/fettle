// 편집 직후 훅(.claude/hooks/ds-lint-feedback.mjs)이 새 기준으로 돌아가는지: 위반은 종료 코드 2 와 stderr, 기준 없음 안내는 세션당 한 번.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const HOOK = join(REPO, ".claude/hooks/ds-lint-feedback.mjs");

const project = (files: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), "ds-hook-"));
  symlinkSync(join(REPO, "tools"), join(root, "tools"));
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
  return root;
};
const run = (root: string, session: string) => spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ session_id: session, tool_input: { file_path: "src/a.tsx" } }), env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: "utf8" });

describe("편집 직후 훅", () => {
  it("위반을 stderr 로 돌려주고 첫 줄에 기준 파일을 말해요", () => {
    const root = project({ "src/tokens.css": ":root{--brand:#4f46e5;--bg:#ffffff;--fg:#111111}", "src/a.tsx": `export const A = () => <p style={{ color: "#4f46e5" }}>a</p>;` });
    const r = run(root, "s-css");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("기준: src/tokens.css");
    expect(r.stderr).toContain("var(--brand)");
  });
  it("토큰을 못 찾으면 안내를 한 번만 넣고 막지 않아요", () => {
    const root = project({ "src/a.tsx": "export const A = () => <p>a</p>;" });
    const first = run(root, "s-none");
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout).hookSpecificOutput.additionalContext).toContain("토큰을 찾지 못했어요");
    const second = run(root, "s-none");
    expect(second.status).toBe(0);
    expect(second.stdout).toBe("");
  });
});

describe("스타터 훅", () => {
  const STARTER_HOOK = join(REPO, "starter/.claude/hooks/ds-lint-feedback.mjs");
  const stub = (report: object) => `process.stdout.write(${JSON.stringify(JSON.stringify(report))});`;
  const starter = (report: object) => project({ "src/a.tsx": "export const A = 1;", ".harness/ds-lint.mjs": stub(report) });
  const runStarter = (root: string, session: string) => spawnSync(process.execPath, [STARTER_HOOK], { input: JSON.stringify({ session_id: session, tool_input: { file_path: "src/a.tsx" } }), env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: "utf8" });
  const v = { file: "src/a.tsx", line: 1, col: 1, rule: "color/token-only", message: "색", how: "토큰으로", fixable: false };

  it("위반 메시지에 기준 줄을 넣어요", () => {
    const r = runStarter(starter({ baseline: { kind: "config", files: [".harness/tokens.css"], line: "기준: .harness/tokens.css (:root 변수, 색 9개)" }, violations: [v] }), "st-1");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("기준: .harness/tokens.css");
  });
  it("새 이름(.fettle/)의 검사기도 읽어요", () => {
    const root = project({ "src/a.tsx": "export const A = 1;", ".fettle/ds-lint.mjs": stub({ baseline: { kind: "config", files: [".fettle/tokens.css"], line: "기준: .fettle/tokens.css" }, violations: [v] }) });
    const r = runStarter(root, "st-fettle");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("기준: .fettle/tokens.css");
  });
  it("기준을 못 찾으면 안내를 한 번만 넣어요", () => {
    const root = starter({ baseline: { kind: "none", files: [], line: "기준: 찾지 못함 (색 검사 꺼짐)", help: "토큰을 찾지 못했어요" }, violations: [] });
    const first = runStarter(root, "st-none");
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout).hookSpecificOutput.additionalContext).toContain("토큰을 찾지 못했어요");
    expect(runStarter(root, "st-none").stdout).toBe("");
  });
});
