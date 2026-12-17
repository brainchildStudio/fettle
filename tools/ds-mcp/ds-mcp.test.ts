// MCP 왕복 시험: 서버를 자식 프로세스(stdio)로 띄우고 SDK 클라이언트로 도구와 리소스를 실제로 불러요.
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RULES } from "../../rules/rules.ts";
import { REPO_ROOT, getTokens, setProjectRoot } from "./core.ts";
import { unifiedDiff } from "./diff.ts";

let client: Client;

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const first = (r.content as { type: string; text: string }[])[0];
  return { isError: !!r.isError, text: first.text, json: () => JSON.parse(first.text) };
};

beforeAll(async () => {
  client = new Client({ name: "ds-mcp-test", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["tools/ds-mcp/index.ts"], cwd: REPO_ROOT, stderr: "pipe" }));
}, 30_000);

afterAll(async () => {
  await client.close();
});

describe("ds-mcp 왕복", () => {
  it("서버 이름은 fettle-mcp 예요", () => {
    expect(client.getServerVersion()?.name).toBe("fettle-mcp");
  });

  it("도구 일곱 개를 알려요", async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort();
    expect(names).toEqual(["get_component", "get_rule", "get_tokens", "lint_code", "list_components", "list_rules", "suggest_fix"]);
  });

  it("list_rules 는 규칙 원천과 같은 개수예요", async () => {
    const rules = (await call("list_rules")).json();
    expect(rules).toHaveLength(RULES.length);
    expect(rules.map((r: { id: string }) => r.id)).toContain("color/token-only");
  });

  it("get_rule 은 전문을 주고, 없는 규칙은 오류로 알려요", async () => {
    const ok = await call("get_rule", { id: "touch/min-44" });
    expect(ok.json()).toMatchObject({ id: "touch/min-44", severity: "error" });
    expect(ok.json().good).toContain("min-h-11");
    const bad = await call("get_rule", { id: "nope/none" });
    expect(bad.isError).toBe(true);
    expect(bad.text).toContain("color/token-only");
  });

  it("get_tokens 는 다이얼에 따라 엔진이 계산한 값을 줘요", async () => {
    const base = (await call("get_tokens", { prefix: "--accent-default" })).json();
    const blue = (await call("get_tokens", { dials: { preset: "blue" }, prefix: "--accent-default" })).json();
    expect(base.vars["--accent-default"]).toBe("#0e0e0e");
    expect(blue.dials.primary).toBe("#1a5cf0");
    expect(blue.vars["--accent-default"]).not.toBe(base.vars["--accent-default"]);
    const hue = (await call("get_tokens", { dials: { hue: 150, primary: "" }, prefix: "--accent-" })).json();
    expect(hue.dials.hue).toBe(150);
    expect(hue.count).toBeGreaterThan(1);
    const dark = (await call("get_tokens", { dials: { theme: "dark" }, prefix: "--surface-canvas" })).json();
    const light = (await call("get_tokens", { dials: { theme: "light" }, prefix: "--surface-canvas" })).json();
    expect(dark.vars["--surface-canvas"]).not.toBe(light.vars["--surface-canvas"]);
  });

  it("get_tokens 는 범위를 벗어난 다이얼을 거절해요", async () => {
    const r = await call("get_tokens", { dials: { hue: 999 } });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("dials.hue");
  });

  it("list_components 와 get_component 는 소스에서 뽑은 값을 줘요", async () => {
    const list = (await call("list_components")).json();
    expect(list.map((c: { name: string }) => c.name)).toEqual(expect.arrayContaining(["Button", "ListRow", "Amount", "BottomCTA"]));
    const button = (await call("get_component", { name: "Button" })).json();
    expect(button.file).toBe("src/ui/Button.tsx");
    expect(button.props.find((p: { name: string }) => p.name === "variant")).toMatchObject({ default: '"primary"', required: false });
    expect(button.tokens).toEqual(expect.arrayContaining(["--button-bg", "--button-radius"]));
    expect(button.example).toContain("<Button");
    expect((await call("get_component", { name: "Nothing" })).isError).toBe(true);
  });

  it("lint_code 는 규칙을 어긴 코드의 위반과 점수를 줘요", async () => {
    const bad = (await call("lint_code", { code: `export const A = () => <button style={{ color: "#8a8a8a", padding: "7px" }}>확인하기</button>;`, filename: "a.tsx" })).json();
    expect(bad.summary.violations).toBeGreaterThanOrEqual(3);
    expect(bad.violations.map((v: { rule: string }) => v.rule)).toEqual(expect.arrayContaining(["color/token-only", "space/scale", "copy/button-noun"]));
    expect(bad.score).toBeLessThan(100);
    const good = (await call("lint_code", { code: `export const A = () => <button style={{ color: "var(--text-default)" }}>확인</button>;`, filename: "a.tsx" })).json();
    expect(good).toMatchObject({ score: 100, summary: { violations: 0 } });
  });

  it("suggest_fix 는 자동 수정을 diff 로 주고 파일은 건드리지 않아요", async () => {
    const code = `export const A = () => <button style={{ padding: "7px" }}>확인하기</button>;`;
    const r = (await call("suggest_fix", { code, filename: "a.tsx" })).json();
    expect(r.changed).toBe(true);
    expect(r.diff).toContain("--- a/a.tsx");
    expect(r.diff).toContain("-export const A = () => <button style={{ padding: \"7px\" }}>확인하기</button>;");
    expect(r.diff).toContain(">확인</button>");
    expect(r.remaining.count).toBe(0);
    const none = (await call("suggest_fix", { code: "export const B = 1;", filename: "b.ts" })).json();
    expect(none).toMatchObject({ changed: false, diff: "" });
  });

  it("리소스 llms.txt 와 DESIGN.md 를 그대로 읽어 줘요", async () => {
    const uris = (await client.listResources()).resources.map((r) => r.uri).sort();
    expect(uris).toEqual(["ds://DESIGN.md", "ds://llms.txt"]);
    const llms = await client.readResource({ uri: "ds://llms.txt" });
    expect((llms.contents[0] as { text: string }).text).toBe(readFileSync(join(REPO_ROOT, "llms.txt"), "utf8"));
    const design = await client.readResource({ uri: "ds://DESIGN.md" });
    expect((design.contents[0] as { text: string }).text.startsWith("# DESIGN.md")).toBe(true);
  });
});

describe("unifiedDiff", () => {
  it("바뀐 줄만 지우고 더한 줄로 보여 줘요", () => {
    const d = unifiedDiff("x.ts", "a\nb\nc\nd\ne\nf", "a\nb\nC\nd\ne\nf");
    expect(d).toBe("--- a/x.ts\n+++ b/x.ts\n@@ -1,5 +1,5 @@\n a\n b\n-c\n+C\n d\n e\n");
    expect(unifiedDiff("x.ts", "same", "same")).toBe("");
  });
});

describe("ds-mcp 설치한 프로젝트 기준", () => {
  it.each(["FETTLE_PROJECT_DIR", "HARNESS_PROJECT_DIR"])("%s 의 토큰으로 검사하고 기준 파일을 알려 줘요", async (envName) => {
    const dir = mkdtempSync(join(tmpdir(), "ds-mcp-proj-"));
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/tokens.css"), ":root{--brand:#4f46e5;--bg:#ffffff;--fg:#111111}");
    const c = new Client({ name: "ds-mcp-proj", version: "1.0.0" });
    await c.connect(new StdioClientTransport({ command: process.execPath, args: [join(REPO_ROOT, "tools/ds-mcp/index.ts")], cwd: dir, env: { ...(process.env as Record<string, string>), [envName]: dir }, stderr: "pipe" }));
    try {
      const r = await c.callTool({ name: "lint_code", arguments: { code: `export const A = () => <p style={{ color: "#4f46e5" }}>a</p>;`, filename: "a.tsx" } });
      const out = JSON.parse((r.content as { text: string }[])[0].text);
      expect(out.baseline).toContain("src/tokens.css");
      expect(out.violations[0].how).toContain("var(--brand)");
      const list = JSON.parse(((await c.callTool({ name: "list_components", arguments: {} })).content as { text: string }[])[0].text);
      expect(list).toEqual([]);
      const llms = await c.readResource({ uri: "ds://llms.txt" });
      expect((llms.contents[0] as { text: string }).text).toContain("llms.txt 이 없어요");
    } finally {
      await c.close();
    }
  }, 30_000);
});

describe("get_tokens: 설치한 프로젝트의 토큰", () => {
  it("프로젝트에 자기 토큰이 있으면 엔진 값 대신 그 토큰을 줘요", () => {
    const root = mkdtempSync(join(tmpdir(), "ds-mcp-tokens-"));
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src/t.css"), ':root{--brand:#4f46e5;--bg:#ffffff;--fg:#111111}\n[data-theme="dark"]{--bg:#000000}');
    setProjectRoot(root);
    try {
      const all = getTokens({}) as { source: string; vars: Record<string, string>; dark?: Record<string, string>; baseline?: string };
      expect(all.source).toBe("project");
      expect(Object.keys(all.vars)).toEqual(["--brand", "--bg", "--fg"]);
      expect(all.dark).toEqual({ "--bg": "#000000" });
      expect(all.baseline).toContain("src/t.css");
      expect(Object.keys((getTokens({}, "--b") as { vars: object }).vars)).toEqual(["--brand", "--bg"]);
    } finally {
      setProjectRoot(REPO_ROOT);
    }
  });
});
