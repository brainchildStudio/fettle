import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runInit } from "./init.ts";
import { APP, project } from "./helpers.test-util.ts";

describe("init", () => {
  it("토큰을 찾아 설정, DESIGN.md, llms.txt 를 만들어요", () => {
    const root = project(APP);
    const r = runInit(root);
    expect(r.created.sort()).toEqual(["DESIGN.md", "ds-lint.config.json", "llms.txt"]);
    expect(r.skipped).toEqual([]);
    const design = readFileSync(join(root, "DESIGN.md"), "utf8");
    expect(design).toContain('brand: "#ff0000"');
    expect(design).toContain("`var(--brand)`");
    expect(design).toContain("src/index.css");
    expect(readFileSync(join(root, "llms.txt"), "utf8")).toContain("fettle lint");
    expect(JSON.parse(readFileSync(join(root, "ds-lint.config.json"), "utf8")).include).toEqual(["src"]);
  });

  it("이미 있는 파일은 덮어쓰지 않고 건너뛰었다고 알려요", () => {
    const root = project({ ...APP, "DESIGN.md": "내 문서", "llms.txt": "내 요약", "ds-lint.config.json": '{"include":["app"]}' });
    const r = runInit(root);
    expect(r.created).toEqual([]);
    expect(r.skipped.sort()).toEqual(["DESIGN.md", "ds-lint.config.json", "llms.txt"]);
    expect(readFileSync(join(root, "DESIGN.md"), "utf8")).toBe("내 문서");
    expect(readFileSync(join(root, "llms.txt"), "utf8")).toBe("내 요약");
    expect(readFileSync(join(root, "ds-lint.config.json"), "utf8")).toBe('{"include":["app"]}');
  });

  it("두 번 돌려도 첫 결과가 그대로예요", () => {
    const root = project(APP);
    runInit(root);
    writeFileSync(join(root, "DESIGN.md"), "손으로 고침");
    const again = runInit(root);
    expect(again.created).toEqual([]);
    expect(readFileSync(join(root, "DESIGN.md"), "utf8")).toBe("손으로 고침");
  });

  it("--dry-run 은 파일을 만들지 않아요", () => {
    const root = project(APP);
    const r = runInit(root, { dryRun: true });
    expect(r.created.length).toBe(3);
    expect(existsSync(join(root, "DESIGN.md"))).toBe(false);
  });

  it("토큰이 없으면 설정만 만들고 이유를 알려요", () => {
    const root = project({ "package.json": "{}", "src/App.tsx": "export const A = 1;\n" });
    const r = runInit(root);
    expect(r.created).toEqual(["ds-lint.config.json"]);
    expect(r.notes.join("\n")).toContain("토큰을 찾지 못해");
  });

  it("Tailwind v3 설정의 색으로도 만들어요", () => {
    const root = project({
      "package.json": '{"name":"tw3"}',
      "tailwind.config.js": 'module.exports = { theme: { extend: { colors: { brand: "#ff0000", ink: "#111111", paper: "#ffffff" } } } };',
      "src/App.tsx": "export const A = () => null;\n",
    });
    const r = runInit(root);
    expect(r.created).toContain("DESIGN.md");
    expect(readFileSync(join(root, "DESIGN.md"), "utf8")).toContain('brand: "#ff0000"');
  });

  it("투명도용 채널 변수(-rgb)가 있으면 channelSuffix 를 설정에 적어요", () => {
    const root = project({ ...APP, "src/index.css": ":root{--brand:#ff0000;--ink:#10131a;--ink-rgb: 16 19 26}" });
    const r = runInit(root);
    expect(JSON.parse(readFileSync(join(root, "ds-lint.config.json"), "utf8")).channelSuffix).toBe("-rgb");
    expect(r.notes.join("\n")).toContain("channelSuffix");
  });

  it("채널 변수가 없으면 channelSuffix 를 적지 않아요", () => {
    const root = project(APP);
    runInit(root);
    expect(JSON.parse(readFileSync(join(root, "ds-lint.config.json"), "utf8"))).not.toHaveProperty("channelSuffix");
  });

  it("토큰 CSS 가 둘 이상이면 눈에 띄게 알리고 고르는 법을 안내해요", () => {
    const root = project({ ...APP, "src/other.css": ":root{--brand:#00aa00;--bg:#ffffff;--fg:#111111;--muted:#666666;--line:#dddddd}" });
    const r = runInit(root);
    expect(r.warnings).toHaveLength(2);
    expect(r.warnings[0]).toMatch(/^주의: 토큰 CSS 가 2개예요\./);
    expect(r.warnings[1]).toContain("/* ds-tokens: 경로 */");
    expect(r.warnings[1]).toContain("tokenScopes");
  });

  it("토큰 CSS 가 하나면 주의를 내지 않아요", () => {
    expect(runInit(project(APP)).warnings).toEqual([]);
  });
});
