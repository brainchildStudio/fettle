import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { discoverBaseline } from "./discover.ts";
import { lintSource, loadConfig } from "./lint.ts";

const project = (files: Record<string, string>, config?: object) => {
  const root = mkdtempSync(join(tmpdir(), "ds-scope-"));
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
  if (config) writeFileSync(join(root, "ds-lint.config.json"), JSON.stringify(config));
  return root;
};

const MAIN = ":root{--brand:#ff0000;--bg:#ffffff;--fg:#111111;--muted:#666666;--line:#dddddd}";
const NAVY = ":root{--night:#12172b;--lantern:#e8542f}";

const TWO_SETS = {
  "src/index.css": MAIN,
  "src/main.tsx": 'import "./index.css";',
  "src/ui/tokens.css": NAVY,
  "src/design/main.tsx": 'import "../ui/tokens.css";\nimport "./page.css";',
  "src/design/page.css": ".a{color:#12172b}",
  "src/app/page.css": ".a{color:#12172b}",
};

describe("토큰 한 벌이 둘일 때 파일에서 가까운 쪽", () => {
  it("다른 토큰 CSS 를 가져오는 폴더만 그쪽 기준으로 봐요", () => {
    const d = discoverBaseline(project(TWO_SETS));
    expect(d.baseline.files).toEqual(["src/index.css"]);
    expect(d.scopes?.map((s) => [s.dir, s.tokensCss])).toEqual([["src/design", ["src/ui/tokens.css"]]]);
    expect(d.baseline.line).toContain("폴더별 기준 src/design -> src/ui/tokens.css");
  });
  it("범위 안은 가까운 토큰으로 맞고, 밖은 기본 토큰과 견줘요", () => {
    const root = project(TWO_SETS);
    const cfg = loadConfig(root);
    expect(lintSource("src/design/page.css", ".a{color:#12172b}", cfg).filter((v) => v.ruleId === "color/token-only")[0].how).toContain("var(--night)");
    const out = lintSource("src/app/page.css", ".a{color:#12172b}", cfg).filter((v) => v.ruleId === "color/token-only")[0];
    expect(out.how).not.toContain("--night");
  });
  it("같은 폴더가 두 토큰 CSS 를 다 가져오면 기본을 써요(어느 쪽인지 몰라서)", () => {
    const d = discoverBaseline(project({ ...TWO_SETS, "src/design/main.tsx": 'import "../index.css";\nimport "../ui/tokens.css";' }));
    expect(d.scopes).toBeUndefined();
  });
  it("범위의 설정 객체는 같은 폴더에서 늘 같아요(프로필 캐시)", async () => {
    const { scopedConfig } = await import("./core.ts");
    const cfg = loadConfig(project(TWO_SETS));
    expect(scopedConfig("src/design/a.css", cfg)).toBe(scopedConfig("src/design/b.tsx", cfg));
    expect(scopedConfig("src/other/a.css", cfg)).toBe(cfg);
  });
});

describe("Tailwind v3 설정", () => {
  const CFG = `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    colors: { transparent: "transparent", white: "#ffffff" },
    extend: {
      colors: {
        brand: { DEFAULT: "#4f46e5", 500: "#6366f1", dark: \`#312e81\` },
        ink: "#111111",
        dyn: require("x").y,
      },
    },
  },
};`;
  it("theme.colors 와 theme.extend.colors 에 적힌 색을 읽어요(글자 그대로인 것만)", () => {
    const d = discoverBaseline(project({ "tailwind.config.js": CFG }));
    expect(d.baseline).toMatchObject({ kind: "tailwind-config", files: ["tailwind.config.js"] });
    expect(d.tokenVars).toEqual({ "--color-white": "#ffffff", "--color-brand": "#4f46e5", "--color-brand-500": "#6366f1", "--color-brand-dark": "#312e81", "--color-ink": "#111111" });
  });
  it("export default 와 ts 도 읽어요", () => {
    const d = discoverBaseline(project({ "tailwind.config.ts": `import type { Config } from "tailwindcss";\nconst config: Config = { theme: { extend: { colors: { a: "#111111", b: "#eeeeee" } } } };\nexport default config;` }));
    expect(Object.keys(d.tokenVars ?? {})).toEqual(["--color-a", "--color-b"]);
  });
  it("CSS 변수가 있으면 CSS 가 먼저예요", () => {
    expect(discoverBaseline(project({ "tailwind.config.js": CFG, "src/t.css": MAIN })).baseline.kind).toBe("css");
  });
  it("가까운 색을 이름으로만 알려 주고 자동 수정은 하지 않아요", () => {
    const root = project({ "tailwind.config.js": CFG });
    const v = lintSource("src/a.tsx", 'export const A = () => <div style={{ color: "#4f46e6" }} />;', loadConfig(root));
    const c = v.find((x) => x.ruleId === "color/token-only")!;
    expect(c.how).toContain("tailwind.config.js 의 colors");
    expect(c.how).toContain("brand");
    expect(c.fix).toBeUndefined();
  });
});

describe("프로젝트 토큰일 때 Fettle 전용 이름을 쓰지 않아요", () => {
  const root = project({ "src/t.css": MAIN });
  it("터치 안내에 hit-44, --touch-min 이 없어요", () => {
    const cfg = loadConfig(root);
    const tsx = lintSource("src/a.tsx", "export const A = () => <button className=\"h-8\">저장</button>;", cfg).find((v) => v.ruleId === "touch/min-44")!;
    expect(tsx.how).not.toContain("hit-44");
    const css = lintSource("src/a.css", ".btn{cursor:pointer;height:30px}", cfg).find((v) => v.ruleId === "touch/min-44")!;
    expect(css.how).not.toContain("--touch-min");
  });
  it("text-heading 같은 Fettle 클래스 이름을 토큰으로 되짚지 않아요", () => {
    const cfg = loadConfig(root);
    const v = lintSource("src/a.tsx", 'export const A = () => <p className="text-heading bg-canvas">가</p>;', cfg);
    expect(v.some((x) => x.ruleId === "contrast/aa")).toBe(false);
  });
});

describe("설정이 토큰 CSS 를 직접 가리켜도", () => {
  it("프로젝트 소스에서 정의하는 변수는 없는 이름으로 보지 않아요", () => {
    const files = { "src/t.css": MAIN, "src/set.ts": 'el.style.setProperty("--dyn-x", "1");', "src/a.css": ".a{margin:var(--dyn-x)}" };
    const root = project(files, { tokensCss: ["src/t.css"] });
    expect(lintSource("src/a.css", files["src/a.css"], loadConfig(root)).some((v) => v.ruleId === "token/exists")).toBe(false);
  });
});
