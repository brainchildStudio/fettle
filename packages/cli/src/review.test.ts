// 검토에서 재현한 입력: 특수문자 경로, 한글 경로, 하위 폴더 검사, 범위 밖 화면 파일, 구문 오류
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runLintCli } from "../../../tools/ds-lint/run.ts";
import { runCheck } from "./check.ts";
import { runHook } from "./hook.ts";
import { baseConfig } from "./init.ts";
import { project, TOKENS } from "./helpers.test-util.ts";

const BAD = 'export default function P() { return <p style={{ color: "#999999" }}>x</p>; }\n';
const OK = "export const A = 1;\n";
const BASE = { "package.json": '{"name":"demo"}', "app/globals.css": TOKENS, "app/index.ts": OK };

const git = (root: string, ...args: string[]) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: root, stdio: "ignore" });
const add = (root: string, files: Record<string, string>) => {
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
};
const commit = (root: string, files: Record<string, string>) => {
  add(root, files);
  git(root, "add", "-A");
  git(root, "commit", "-qm", "c");
};
const repo = (files: Record<string, string> = BASE) => {
  const root = project(files);
  git(root, "init", "-q", "-b", "main");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "base");
  git(root, "checkout", "-qb", "work");
  return root;
};
const check = (root: string, args: string[] = [], env: NodeJS.ProcessEnv = {}) => {
  const lines: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a) => void lines.push(a.join(" ")));
  vi.spyOn(console, "error").mockImplementation((...a) => void lines.push(a.join(" ")));
  const outFile = join(project({}), "out");
  const code = runCheck(["--no-comment", ...args], { GITHUB_OUTPUT: outFile, ...env }, root);
  vi.restoreAllMocks();
  let result = "";
  try {
    result = /result=(\w+)/.exec(readFileSync(outFile, "utf8"))?.[1] ?? "";
  } catch {
    // 검사를 시작하지 못하면 결과 파일이 없어요
  }
  return { code, result, out: lines.join("\n") };
};
const lint = (root: string) => {
  const lines: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a) => void lines.push(a.join(" ")));
  const code = runLintCli(["--root", root]);
  vi.restoreAllMocks();
  return { code, out: lines.join("\n") };
};
afterEach(() => vi.restoreAllMocks());

describe("git 경로", () => {
  it("새로 커밋한 [id], (group) 경로를 검사해요", () => {
    const root = repo();
    commit(root, { "app/[id]/page.tsx": BAD, "app/[slug]/page.tsx": BAD, "app/(g)/page.tsx": BAD });
    for (const args of [[], ["--base", "HEAD~1"]]) {
      const r = check(root, args);
      expect(r.out).toContain("새 위반 3건");
      expect(r.code).toBe(1);
    }
  });

  it("기준에 없는 [id] 파일의 기준 내용에 커밋 로그가 섞이지 않아요", () => {
    const root = repo();
    const html = '<p style="color:#999999">x</p>';
    add(root, { "app/[id]/page.html": `${html}\n` });
    git(root, "add", "-A");
    git(root, "commit", "-qm", html);
    expect(check(root).out).toContain("새 위반 1건");
  });

  it("한글, 공백, 따옴표, 탭이 든 경로를 놓치지 않아요", () => {
    const root = repo();
    commit(root, { "app/한글/page.tsx": BAD, "app/a b.tsx": BAD, 'app/tab"q.tsx': BAD });
    add(root, { "app/새 파일.tsx": BAD });
    expect(check(root).out).toContain("새 위반 4건");
  });

  it("working-directory 가 하위 폴더여도 커밋한 변경을 검사하고 기준과 견줘요", () => {
    const root = repo({ "apps/web/package.json": "{}", "apps/web/app/globals.css": TOKENS, "apps/web/app/old.tsx": BAD });
    commit(root, { "apps/web/app/old.tsx": `${BAD}export const B = 2;\n`, "apps/web/app/page.tsx": BAD });
    const r = check(root, [], { INPUT_WORKING_DIRECTORY: "apps/web" });
    expect(r.out).toContain("바뀐 파일 2개 검사, 새 위반 1건");
    expect(r.code).toBe(1);
  });
});

describe("include 밖의 화면 파일", () => {
  const OLD = { ...BASE, "ds-lint.config.json": '{"include":["src"],"tokensCss":["app/globals.css"]}', "src/a.ts": OK };

  it("바뀐 화면 파일이 모두 범위 밖이면 통과나 점수를 말하지 않고 include 를 안내해요", () => {
    const root = repo(OLD);
    commit(root, { "app/page.tsx": BAD, "components/C.jsx": BAD, "src/b.ts": OK, "dist/x.html": "<p></p>\n", "src/c.test.tsx": BAD });
    const r = check(root);
    expect(r.result).toBe("skipped");
    expect(r.code).toBe(0);
    expect(r.out).toContain("include 밖의 화면 파일 2개");
    expect(r.out).toContain("app/ 1개, components/ 1개");
    expect(r.out).toContain('"app", "components"');
    expect(r.out).not.toContain("디자인 검사 통과");
    expect(r.out).not.toContain("점수");
    const summary = join(project({}), "summary");
    check(root, [], { GITHUB_STEP_SUMMARY: summary });
    expect(readFileSync(summary, "utf8")).toContain("include 밖의 화면 파일 2개");
  });

  it("lint 도 범위 밖 화면 파일 수를 알려요. 제외한 폴더와 파일은 세지 않아요", () => {
    const root = project({ ...OLD, "src/a.tsx": "export const a = 1;\n", "app/page.tsx": BAD, "node_modules/p/x.tsx": BAD, "dist/x.html": "<p></p>\n", "src/c.test.tsx": BAD });
    const r = lint(root);
    expect(r.out).toContain("include 밖의 화면 파일 2개");
    expect(r.out).toContain("app/ 2개");
  });
});

describe("구문 오류 파일", () => {
  const BROKEN = "export const a = <div\n";

  it("파일 이름을 말하고 나머지는 계속 검사해요", () => {
    const root = repo();
    commit(root, { "app/bad.tsx": BROKEN, "app/page.tsx": BAD });
    const r = check(root);
    expect(r.out).toContain("app/bad.tsx");
    expect(r.out).toContain("새 위반 1건");
    expect(r.code).toBe(1);
    const l = lint(root);
    expect(l.out).toContain("app/bad.tsx");
    expect(l.out).toContain("color/token-only");
    expect(l.code).toBe(1);
  });

  it("못 읽은 파일만 있어도 통과라고 하지 않아요", () => {
    const root = repo();
    commit(root, { "app/bad.tsx": BROKEN });
    const r = check(root);
    expect(r.result).toBe("fail");
    expect(r.code).toBe(1);
    expect(r.out).not.toContain("디자인 검사 통과");
    expect(lint(root).code).toBe(1);
    const h = runHook(JSON.stringify({ session_id: "broken", cwd: root, tool_input: { file_path: join(root, "app/bad.tsx") } }), { CLAUDE_PROJECT_DIR: root });
    expect(h.code).toBe(0);
    expect(h.stdout).toContain("구문 오류");
  });
});

describe("구문 오류 CSS 와 다른 문법", () => {
  it("닫히지 않은 CSS 는 읽지 못한 파일이에요", () => {
    const root = project({ ...BASE, "app/bad.css": ".a { color: red;\n" });
    const r = lint(root);
    expect(r.out).toContain("구문 오류로 검사하지 못한 파일 1개: app/bad.css");
    expect(r.code).toBe(1);
  });
});

describe("init 설정", () => {
  it("토큰 정의 폴더를 기본 제외에 넣어요", () => {
    expect(baseConfig(project(BASE)).ignore).toEqual(expect.arrayContaining(["src/tokens/**", "lib/tokens/**"]));
  });
});
