import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCheckInputs } from "./check.ts";

describe("Action 입력", () => {
  it("입력이 없으면 기본값이에요", () => {
    const i = parseCheckInputs([], {}, "/work");
    expect(i).toMatchObject({ root: "/work", base: undefined, comment: true, failOnNew: true });
  });

  it("PR 이면 대상 브랜치를 기준으로 삼아요", () => {
    expect(parseCheckInputs([], { GITHUB_BASE_REF: "main" }, "/work").base).toBe("origin/main");
  });

  it("base 입력이 PR 대상 브랜치보다 먼저예요", () => {
    expect(parseCheckInputs([], { INPUT_BASE: "origin/dev", GITHUB_BASE_REF: "main" }, "/work").base).toBe("origin/dev");
  });

  it("false, 0, no, off 는 꺼요", () => {
    for (const v of ["false", "FALSE", "0", "no", "off"]) {
      const i = parseCheckInputs([], { INPUT_COMMENT: v, INPUT_FAIL_ON_NEW: v }, "/work");
      expect([i.comment, i.failOnNew]).toEqual([false, false]);
    }
    expect(parseCheckInputs([], { INPUT_COMMENT: "true", INPUT_FAIL_ON_NEW: "" }, "/work")).toMatchObject({ comment: true, failOnNew: true });
  });

  it("working-directory 와 comment 파일 위치를 풀어 써요", () => {
    const i = parseCheckInputs([], { INPUT_WORKING_DIRECTORY: "apps/web", RUNNER_TEMP: "/tmp/r" }, "/work");
    expect(i.root).toBe("/work/apps/web");
    expect(i.commentFile).toBe("/tmp/r/fettle-comment.md");
  });

  it("플래그가 환경 입력보다 먼저예요", () => {
    const i = parseCheckInputs(["--base", "origin/x", "--soft", "--no-comment"], { INPUT_BASE: "origin/y" }, "/work");
    expect(i).toMatchObject({ base: "origin/x", failOnNew: false, comment: false });
  });
});

describe("action/action.yml", () => {
  const yml = readFileSync(join(import.meta.dirname, "../../../action/action.yml"), "utf8");
  it("입력 이름이 check 가 읽는 환경변수와 맞아요", () => {
    for (const [input, env] of [["base", "INPUT_BASE"], ["comment", "INPUT_COMMENT"], ["fail-on-new", "INPUT_FAIL_ON_NEW"], ["working-directory", "INPUT_WORKING_DIRECTORY"]]) {
      expect(yml).toContain(`  ${input}:`);
      expect(yml).toContain(`${env}: \${{ inputs.${input} }}`);
    }
  });
  it("번들을 액션 폴더 옆 plugin/dist 에서 써요", () => {
    expect(yml).toContain("${{ github.action_path }}/../plugin/dist/cli.mjs");
  });
});
