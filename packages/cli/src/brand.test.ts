import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP, project } from "./helpers.test-util.ts";
import brand from "../../../brand.json" with { type: "json" };

const ROOT = join(import.meta.dirname, "../../..");
const read = (f: string) => JSON.parse(readFileSync(join(ROOT, f), "utf8"));

describe("이름은 brand.json 한 곳에서만", () => {
  it("만들어진 매니페스트가 brand.json 과 같아요 (달라졌으면 pnpm plugin:build)", () => {
    const plugin = read("plugin/.claude-plugin/plugin.json");
    expect([plugin.name, plugin.version]).toEqual([brand.name, brand.version]);
    const market = read(".claude-plugin/marketplace.json");
    expect(market.name).toBe(brand.marketplace);
    expect(market.plugins[0]).toMatchObject({ name: brand.name, source: "./plugin" });
    const pkg = read("packages/cli/package.json");
    expect(pkg.name).toBe(brand.npm);
    expect(Object.keys(pkg.bin)).toEqual([brand.name]);
    expect(readFileSync(join(ROOT, "plugin/bin", brand.name), "utf8")).toContain("dist/cli.mjs");
    expect(readFileSync(join(ROOT, "plugin/skills/ds-screen/SKILL.md"), "utf8")).toContain(`${brand.name} lint`);
  });

  it("훅은 플러그인에 묶인 파일을 쓰고 Write, Edit 에 걸려요", () => {
    const h = read("plugin/hooks/hooks.json").hooks.PostToolUse[0];
    expect(h.matcher).toBe("Write|Edit");
    expect(h.hooks[0].command).toBe('node "${CLAUDE_PLUGIN_ROOT}/dist/cli.mjs" hook');
  });

  it("번들 안에 레포 경로가 새지 않아요", () => {
    const bundle = readFileSync(join(ROOT, "plugin/dist/cli.mjs"), "utf8");
    expect(bundle).not.toContain("tools/ds-lint");
    expect(bundle).not.toContain("tokenjig");
  });
});

describe("묶인 파일을 실제로 돌려요", () => {
  const bundle = join(ROOT, "plugin/dist/cli.mjs");
  const root = project({ ...APP, "src/App.tsx": 'export const A = () => <p style={{ color: "#999999" }}>x</p>;\n' });
  const hook = (file: string) => spawnSync(process.execPath, [bundle, "hook"], { input: JSON.stringify({ cwd: root, tool_input: { file_path: join(root, file) } }), env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: "utf8" });

  it("훅: 위반이면 종료 코드 2 와 안내가 stderr 로, 깨끗하면 0", () => {
    const bad = hook("src/App.tsx");
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain("기준: src/index.css");
    expect(hook("src/index.css").status).toBe(0);
  });

  it("init, --app 자리표시, 도움말", () => {
    const run = (...a: string[]) => spawnSync(process.execPath, [bundle, ...a], { cwd: root, encoding: "utf8" });
    expect(run("init").stdout).toContain("만들었어요: DESIGN.md");
    const app = run("init", "--app");
    expect(app.status).toBe(1);
    expect(app.stderr).toContain("아직 구현하지 않았어요");
    expect(run("--help").stdout).toContain("fettle init");
  });
});
