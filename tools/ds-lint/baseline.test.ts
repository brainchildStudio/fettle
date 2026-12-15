import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRESETS, presetRules } from "../../rules/presets.ts";
import { discoverBaseline } from "./discover.ts";
import { fixSource, lintSource, loadConfig } from "./lint.ts";
import { colorToHex, deriveScales, designMdTokens, normalizeColors, readCssTokens } from "./tokens-read.ts";

/** 파일 몇 개로 프로젝트 폴더를 만든다 */
const project = (files: Record<string, string>, config?: object) => {
  const root = mkdtempSync(join(tmpdir(), "ds-base-"));
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
  if (config) writeFileSync(join(root, "ds-lint.config.json"), JSON.stringify(config));
  return root;
};
const ids = (root: string, file: string, src: string) => lintSource(file, src, loadConfig(root)).map((v) => v.ruleId);

const ROOT_CSS = ":root{--brand:#4f46e5;--bg:#ffffff;--fg:#111111;--space-1:4px;--space-2:8px;--text-sm:14px;--text-md:16px;--text-lg:20px}";
const THEME_CSS = `@import "tailwindcss";
@theme {
  --color-brand: oklch(0.511 0.262 276.97);
  --color-surface: rgb(255 255 255);
  --color-ink: hsl(0 0% 7%);
  --spacing: 0.25rem;
}`;
const DESIGN_MD = `---
version: alpha
name: Demo
colors:
  primary: "#1A1C1E"
  secondary: "#6C7278"
  accent: "{colors.primary}"
typography:
  body:
    fontFamily: Pretendard
    fontSize: 16px
  small:
    fontSize: 12px
  large:
    fontSize: 24px
spacing:
  sm: 8px
  md: 16px
---
# Demo
`;

describe("읽기: CSS :root", () => {
  it(":root, 어두운 테마 선택자, prefers-color-scheme 를 나눠 읽어요", () => {
    const t = readCssTokens(`:root{--a:#111111;--b:#ffffff} [data-theme="dark"]{--a:#eeeeee} .dark{--c:#222222} @media (prefers-color-scheme: dark){:root{--b:#000000}} .card{--local:#abcdef}`);
    expect(t.light).toEqual({ "--a": "#111111", "--b": "#ffffff" });
    expect(t.dark).toEqual({ "--a": "#eeeeee", "--c": "#222222", "--b": "#000000" });
  });
  it(":root 에 color-scheme: dark 하나뿐이면 어두운 앱이에요", () => {
    expect(readCssTokens(":root{color-scheme:dark;--a:#000000}").scheme).toBe("dark");
    expect(readCssTokens(":root{color-scheme:light dark;--a:#000000}").scheme).toBeUndefined();
  });
});

describe("읽기: Tailwind v4 @theme", () => {
  it("@theme 변수를 읽고 oklch, rgb, hsl 을 hex 로 바꿔요", () => {
    const t = readCssTokens(THEME_CSS);
    expect(t.themeVars).toBe(4);
    const hex = normalizeColors(t.light);
    expect(hex["--color-brand"]).toMatch(/^#[0-9a-f]{6}$/);
    expect(hex["--color-surface"]).toBe("#ffffff");
    expect(hex["--color-ink"]).toBe("#121212");
  });
  it("--color-*: initial 은 값이 아니라 초기화라서 건너뛰어요", () => {
    expect(readCssTokens("@theme{--color-*:initial;--color-a:#111111}").light).toEqual({ "--color-a": "#111111" });
  });
  it("알파가 있는 색은 hex 로 바꾸지 않아요", () => {
    expect(colorToHex("rgb(0 0 0 / 50%)")).toBeNull();
    expect(colorToHex("#abc")).toBe("#abc");
  });
});

describe("읽기: DESIGN.md 머리말", () => {
  it("colors 를 읽고 {colors.x} 참조를 따라가요", () => {
    const t = designMdTokens(DESIGN_MD)!;
    expect(t.vars).toEqual({ "--color-primary": "#1a1c1e", "--color-secondary": "#6c7278", "--color-accent": "#1a1c1e" });
    expect(t.scales.typeScale).toEqual([12, 16, 24]);
    expect(t.scales.spaceStep).toBe(8);
  });
  it("머리말이 없거나 색이 둘 미만이면 기준이 아니에요", () => {
    expect(designMdTokens("# 그냥 문서\n")).toBeNull();
    expect(designMdTokens("---\ncolors:\n  a: \"#111111\"\n---\n")).toBeNull();
  });
});

describe("글자 크기와 간격 단위 뽑기", () => {
  it("--text-* 크기 단계와 --space-* 의 최대공약수를 읽어요", () => {
    expect(deriveScales({ "--text-sm": "14px", "--text-md": "1rem", "--text-lg": "20px", "--text-lg-line-height": "28px", "--space-1": "4px", "--space-2": "8px", "--space-3": "12px" })).toMatchObject({ typeScale: [14, 16, 20], spaceStep: 4 });
  });
  it("글자 크기 변수가 셋 미만이면 단계를 만들지 않아요", () => {
    expect(deriveScales({ "--text-sm": "14px", "--text-md": "16px" }).typeScale).toBeUndefined();
  });
});

describe("기준 찾기", () => {
  it("CSS :root 를 찾고 첫 줄에 어느 파일인지 말해요", () => {
    const d = discoverBaseline(project({ "src/tokens.css": ROOT_CSS, "src/a.tsx": "export {}" }));
    expect(d.baseline).toMatchObject({ kind: "css", files: ["src/tokens.css"] });
    expect(d.baseline.line).toContain("src/tokens.css");
    expect(d.scales).toMatchObject({ spaceStep: 4, typeScale: [14, 16, 20] });
  });
  it("Tailwind @theme 를 찾아요", () => {
    expect(discoverBaseline(project({ "src/app.css": THEME_CSS })).baseline).toMatchObject({ kind: "tailwind", files: ["src/app.css"] });
  });
  it("DESIGN.md 머리말을 마지막 수단으로 읽어요", () => {
    const d = discoverBaseline(project({ "DESIGN.md": DESIGN_MD }));
    expect(d.baseline).toMatchObject({ kind: "design-md", files: ["DESIGN.md"] });
    expect(Object.keys(d.tokenVars!)).toContain("--color-primary");
  });
  it("CSS 가 있으면 DESIGN.md 보다 먼저예요", () => {
    expect(discoverBaseline(project({ "src/tokens.css": ROOT_CSS, "DESIGN.md": DESIGN_MD })).baseline.kind).toBe("css");
  });
  it("색 변수가 가장 많은 CSS 를 골라요(이름이 tokens 여도 작으면 져요)", () => {
    const d = discoverBaseline(project({ "src/ui/tokens.css": ":root{--a:#111111;--b:#222222}", "src/index.css": ":root{--a:#111111;--b:#222222;--c:#333333;--d:#444444}" }));
    expect(d.baseline.files).toEqual(["src/index.css"]);
    expect(d.baseline.line).toContain("다른 후보 src/ui/tokens.css");
  });
  it("가져온 CSS 의 변수까지 세요", () => {
    const root = project({ "src/index.css": '@import "./tok.css";', "src/tok.css": ROOT_CSS });
    const cfg = loadConfig(root);
    expect(cfg.baseline?.files).toEqual(["src/index.css"]);
    expect(lintSource("src/a.css", ".a{color:#4f46e5}", cfg).map((v) => v.how).join()).toContain("var(--brand)");
  });
  it("node_modules 와 숨은 폴더는 보지 않아요", () => {
    expect(discoverBaseline(project({ "node_modules/x/tokens.css": ROOT_CSS, ".cache/t.css": ROOT_CSS })).baseline.kind).toBe("none");
  });
  it("아무것도 없으면 none 이고 안내 글을 줘요", () => {
    const d = discoverBaseline(project({ "src/a.tsx": "export {}" }));
    expect(d.baseline.kind).toBe("none");
    expect(d.baseline.help).toContain("tokensCss");
  });
});

describe("loadConfig 기본값", () => {
  it("설치한 프로젝트는 프리셋 없음, 프로젝트 토큰이 기준이에요", () => {
    const cfg = loadConfig(project({ "src/tokens.css": ROOT_CSS }));
    expect(cfg.presets).toEqual([]);
    expect(cfg.tokens).toBe("auto");
    expect(cfg.tokensCss).toEqual(["src/tokens.css"]);
    expect(cfg.spaceStep).toBe(4);
  });
  it("설정의 tokensCss 가 탐색보다 먼저예요", () => {
    const cfg = loadConfig(project({ "src/tokens.css": ROOT_CSS, "other.css": ":root{--z:#123456}" }, { tokensCss: ["other.css"] }));
    expect(cfg.baseline).toMatchObject({ kind: "config", files: ["other.css"] });
  });
  it("설정에 적은 값이 토큰에서 읽은 값보다 먼저예요", () => {
    expect(loadConfig(project({ "src/tokens.css": ROOT_CSS }, { spaceStep: 2 })).spaceStep).toBe(2);
  });
  it('tokens: "builtin" 은 Fettle 자기 토큰을 써요', () => {
    expect(loadConfig(project({ "src/tokens.css": ROOT_CSS }, { tokens: "builtin" })).baseline?.kind).toBe("builtin");
  });
  it("모르는 프리셋은 있는 이름을 알려 주며 멈춰요", () => {
    expect(() => loadConfig(project({}, { presets: ["koo"] }))).toThrow(/koo.*ko/);
  });
});

describe("기준 없음", () => {
  const root = project({ "src/a.tsx": "export {}" });
  it("색을 토큰과 견주지 않고, 대비와 터치 영역은 그대로 봐요", () => {
    const r = ids(root, "src/a.tsx", `export const A = () => <button style={{ color: "#999999", background: "#ffffff", height: 32 }}>확인</button>;`);
    expect(r).not.toContain("color/token-only");
    expect(r).not.toContain("token/exists");
    expect(r).toContain("contrast/aa");
    expect(r).toContain("touch/min-44");
  });
  it("프로젝트에 없는 Fettle 토큰을 권하지 않아요", () => {
    const r = lintSource("src/a.css", ".a{color:var(--text-default)}", loadConfig(root));
    expect(r).toHaveLength(0);
  });
});

describe("기준 읽기 결과", () => {
  it("프로젝트 브랜드 색 #4f46e5 를 없는 색으로 보지 않고 프로젝트 토큰으로 안내해요", () => {
    const root = project({ "src/tokens.css": ROOT_CSS });
    const cfg = loadConfig(root);
    const src = `export const A = () => <p style={{ color: "#4f46e5" }}>a</p>;`;
    const v = lintSource("src/a.tsx", src, cfg).find((x) => x.ruleId === "color/token-only")!;
    expect(v.how).toContain("var(--brand)");
    expect(fixSource("src/a.tsx", src, cfg).text).toContain("var(--brand)");
  });
  it("Tailwind 의 oklch 토큰도 hex 와 같은 색으로 맞춰요", () => {
    const cfg = loadConfig(project({ "src/app.css": THEME_CSS }));
    const hex = normalizeColors(readCssTokens(THEME_CSS).light)["--color-brand"];
    const v = lintSource("src/a.css", `.a{color:${hex}}`, cfg).find((x) => x.ruleId === "color/token-only")!;
    expect(v.how).toContain("--color-brand");
  });
  it("@theme 의 정의 자리는 위반이 아니에요", () => {
    expect(lintSource("src/app.css", THEME_CSS, loadConfig(project({ "src/app.css": THEME_CSS }))).filter((v) => v.ruleId === "color/token-only")).toHaveLength(0);
  });
  it("어두운 테마 값을 덮어쓰는 정의도 위반이 아니고, 어두운 테마 대비도 재요", () => {
    const css = ":root{--bg:#ffffff;--fg:#111111;--mid:#888888}[data-theme=dark]{--bg:#111111;--fg:#eeeeee;--mid:#888888}";
    const cfg = loadConfig(project({ "src/tokens.css": css }));
    expect(lintSource("src/tokens.css", css, cfg).filter((v) => v.ruleId === "color/token-only")).toHaveLength(0);
    const r = lintSource("src/a.css", ".a{color:var(--mid);background:var(--fg)}", cfg);
    expect(r.some((v) => v.ruleId === "contrast/aa" && /어두운/.test(v.message))).toBe(true);
  });
  it("DESIGN.md 기준은 토큰 이름만 알려 주고 var() 로 고치지 않아요", () => {
    const cfg = loadConfig(project({ "DESIGN.md": DESIGN_MD }));
    const v = lintSource("src/a.tsx", `export const A = () => <p style={{ color: "#1a1c1e" }}>a</p>;`, cfg).find((x) => x.ruleId === "color/token-only")!;
    expect(v.fix).toBeUndefined();
    expect(v.how).toContain("DESIGN.md");
    expect(v.how).toContain("primary");
  });
  it("다른 파일에서 정의한 변수는 없는 이름으로 보지 않아요", () => {
    const root = project({ "src/tokens.css": ROOT_CSS, "src/Tile.tsx": `export const T = () => <div style={{ "--tile-bg": "red" } as never} />;` });
    expect(ids(root, "src/a.css", ".a{background:var(--tile-bg)}")).not.toContain("token/exists");
    expect(ids(root, "src/a.css", ".a{background:var(--nope)}")).toContain("token/exists");
  });
});

describe("규칙 묶음", () => {
  const root = project({ "src/tokens.css": ROOT_CSS });
  const copy = `export const A = () => <button>확인하기</button>;\nexport const B = "a \u2014 b";`;
  it("기본은 색, 간격, 터치 영역, 대비 넷이에요(문구 규칙은 꺼짐)", () => {
    expect([...presetRules(undefined)].sort()).toEqual(["color/token-only", "contrast/aa", "space/scale", "token/exists", "touch/min-44"]);
    expect(ids(root, "src/a.tsx", copy)).toEqual([]);
  });
  it("ko 프리셋을 켜면 버튼 명사형, 긴 줄표가 켜져요", () => {
    const cfg = loadConfig(project({ "src/tokens.css": ROOT_CSS }, { presets: ["ko"] }));
    expect(lintSource("src/a.tsx", copy, cfg).map((v) => v.ruleId)).toEqual(expect.arrayContaining(["copy/button-noun", "copy/no-emdash"]));
  });
  it("설정의 rules 로 직접 켜도 돼요", () => {
    const cfg = loadConfig(project({ "src/tokens.css": ROOT_CSS }, { rules: { "copy/no-emdash": "warn" } }));
    expect(lintSource("src/a.tsx", copy, cfg).map((v) => v.ruleId)).toContain("copy/no-emdash");
  });
  it("프로젝트가 글자 크기 단계를 정했으면 type/scale 이 저절로 켜져요", () => {
    expect(ids(root, "src/a.css", ".a{font-size:13px}")).toContain("type/scale");
    expect(ids(project({ "src/tokens.css": ":root{--a:#111111;--b:#222222}" }), "src/a.css", ".a{font-size:13px}")).not.toContain("type/scale");
  });
  it("간격 변수가 없으면 4의 배수라고 짐작하지 않아요", () => {
    const bare = project({ "src/tokens.css": ":root{--a:#111111;--b:#222222}" });
    expect(ids(bare, "src/a.css", ".a{padding:6px}")).not.toContain("space/scale");
    expect(ids(root, "src/a.css", ".a{padding:6px}")).toContain("space/scale");
  });
  it("프리셋은 이름이 모두 있어요", () => {
    expect(Object.keys(PRESETS)).toEqual(expect.arrayContaining(["ko", "brainchild"]));
    expect(presetRules(["brainchild"]).has("copy/haeyo")).toBe(true);
  });
});
