import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, fixSource, lintSource } from "./lint.ts";
import type { LintConfig } from "./types.ts";

const root = mkdtempSync(join(tmpdir(), "ds-exists-"));
mkdirSync(join(root, "src"));
writeFileSync(join(root, "src/tokens.css"), ":root{--accent-default:#3366ff;--surface-canvas:#fff}\n[data-theme=dark]{--dark-only:#000}");
writeFileSync(join(root, "src/row.css"), ".row{--row-h:48px;height:var(--row-h)}");
const cfg = (extra: Partial<LintConfig> = {}): LintConfig => ({ ...DEFAULT_CONFIG, root, tokensCss: ["src/tokens.css"], ...extra });
const hits = (file: string, src: string, c = cfg()) => lintSource(file, src, c).filter((v) => v.ruleId === "token/exists");

describe("token/exists", () => {
  it("정의된 토큰은 통과해요 (다른 테마 블록에 있어도)", () => {
    expect(hits("src/a.css", ".a{color:var(--accent-default);background:var(--dark-only)}")).toHaveLength(0);
    expect(hits("src/a.tsx", `export const a = <div style={{ background: "var(--surface-canvas)" }} />;`)).toHaveLength(0);
  });
  it("없는 이름은 위반이고 가장 가까운 토큰을 알려 줘요", () => {
    const [v] = hits("src/a.tsx", `export const a = <button style={{ background: "var(--accent)" }}>송금</button>;`);
    expect(v.severity).toBe("error");
    expect(v.how).toContain("var(--accent-default)");
    expect(v.fix).toBeUndefined();
  });
  it("오타도 가까운 이름을 알려 줘요", () => {
    const [v] = hits("src/a.css", ".a{color:var(--surface-canvs)}");
    expect(v.how).toContain("var(--surface-canvas)");
  });
  it("폴백이 있어도 위반이에요", () => {
    expect(hits("src/a.css", ".a{color:var(--muted, #888)}")).toHaveLength(1);
  });
  it("같은 파일의 지역 변수는 통과해요 (CSS, 인라인 style)", () => {
    expect(hits("src/a.css", ".a{--row:10px;padding:var(--row)}")).toHaveLength(0);
    expect(hits("src/a.tsx", `export const a = <ul style={{ "--row": "48px" }} className="h-[var(--row)]" />;`)).toHaveLength(0);
  });
  it("가져오는 로컬 CSS 의 변수는 통과해요", () => {
    expect(hits("src/a.tsx", `import "./row.css";\nexport const a = <i style={{ height: "var(--row-h)" }} />;`)).toHaveLength(0);
    expect(hits("src/b.tsx", `export const a = <i style={{ height: "var(--row-h)" }} />;`)).toHaveLength(1);
  });
  it("--tw-* 와 tokenAllow 는 통과해요", () => {
    expect(hits("src/a.css", ".a{transform:translateX(var(--tw-translate-x))}")).toHaveLength(0);
    expect(hits("src/a.css", ".a{color:var(--radix-x)}", cfg({ tokenAllow: ["--radix-*"] }))).toHaveLength(0);
    expect(hits("src/a.css", ".a{color:var(--radix-x)}")).toHaveLength(1);
  });
  it("주석, 템플릿으로 이어 만드는 이름, ds-allow 는 건너뛰어요", () => {
    expect(hits("src/a.css", "/* var(--nope) */ .a{color:red}")).toHaveLength(0);
    expect(hits("src/a.tsx", "export const f = (n: number) => `var(--space-${n})`;")).toHaveLength(0);
    expect(hits("src/a.tsx", `// ds-allow token/exists: 바깥에서 주입\nexport const a = <i style={{ color: "var(--ext)" }} />;`)).toHaveLength(0);
  });
  it("--fix 는 아무것도 고치지 않아요", () => {
    const src = ".a{color:var(--accent)}";
    expect(fixSource("src/a.css", src, cfg()).text).toBe(src);
  });
  it("앱 설정 없이 Fettle 자기 토큰으로도 검사해요", () => {
    expect(hits("src/a.css", ".a{color:var(--text-default)}", DEFAULT_CONFIG)).toHaveLength(0);
    expect(hits("src/a.css", ".a{color:var(--accent)}", DEFAULT_CONFIG)).toHaveLength(1);
  });
});
