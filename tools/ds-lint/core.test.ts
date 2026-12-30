import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, applyFixes, designScore, fixSource, lintSource, summarize } from "./core.ts";

const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^"'\n]*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']/g;

describe("core 는 Node 없이 돈다", () => {
  it("core.ts 에서 닿는 모든 파일에 node: 나 파일 읽기 import 가 없다", () => {
    const seen = new Set<string>();
    const bare = new Set<string>();
    const walk = (abs: string) => {
      if (seen.has(abs)) return;
      seen.add(abs);
      const src = readFileSync(abs, "utf8");
      for (const m of src.matchAll(IMPORT)) {
        const spec = m[1] ?? m[2];
        if (spec.startsWith(".")) {
          const next = resolve(dirname(abs), spec);
          if (existsSync(next)) walk(next);
        } else bare.add(spec);
      }
    };
    walk(resolve(import.meta.dirname, "core.ts"));
    expect(seen.size).toBeGreaterThan(8);
    expect([...bare].filter((s) => s.startsWith("node:") || s === "fs" || s === "path" || s === "oxc-parser")).toEqual([]);
    expect([...bare].sort()).toEqual(["postcss"]);
  });

  it("공개 함수가 있다", () => {
    expect(typeof lintSource).toBe("function");
    expect(typeof applyFixes).toBe("function");
    expect(typeof fixSource).toBe("function");
    expect(typeof summarize).toBe("function");
    expect(designScore(1, 1)).toBe(93);
    expect(DEFAULT_CONFIG.maxColorDistance).toBe(0.05);
  });

  it("tokenVars 로 토큰을 값으로 받는다(파일을 읽지 않는다)", () => {
    const cfg = { ...DEFAULT_CONFIG, tokensCss: ["없는 파일.css"], tokenVars: { "--brand": "#336699", "--ink": "#111111" } };
    const vs = lintSource("a.css", ".a { color: var(--nope); }", cfg);
    expect(vs.find((v) => v.ruleId === "token/exists")?.how).toContain("var(--");
    expect(lintSource("a.css", ".a { color: var(--brand); }", cfg).filter((v) => v.ruleId === "token/exists")).toEqual([]);
  });
});

describe("HTML 검사", () => {
  const html = `<!doctype html>
<html><head><style>
.a { color: #ff0000; font-size: 11px; }
/* ds-allow color/token-only: 예외 */
.b { background: #00ff00; }
</style></head>
<body>
<p style="padding: 7px; color: #123456">송금 — 확인</p>
<div class="p-[7px] text-[13px] bg-[#fff]">x</div>
<script>const s = '<p style="padding:7px">';</script>
<!-- <p style="padding:9px"> -->
</body></html>`;
  const vs = lintSource("a.html", html);
  const at = (rule: string, snippet: string) => vs.find((v) => v.ruleId === rule && v.snippet === snippet);

  it("<style> 블록, style 속성, class 속성, 긴 줄표를 찾고 위치가 원문 기준이다", () => {
    for (const v of vs) {
      // 색이 토큰과 멀면 알리기만 하고 고칠 위치를 주지 않는다
      if (v.ruleId === "color/token-only" && !v.fix) continue;
      expect(v.fix, `${v.ruleId} ${v.snippet}`).toBeDefined();
      // 긴 줄표 수정은 앞뒤 공백까지 바꾸므로 그 글자가 범위 안에 들어 있는지만 본다
      expect(html.slice(v.fix!.start, v.fix!.end)).toContain(v.ruleId === "copy/no-emdash" ? "—" : v.snippet!);
    }
    expect(at("color/token-only", "#ff0000")?.line).toBe(3);
    expect(at("type/scale", "11px")?.line).toBe(3);
    expect(at("space/scale", "7px")?.line).toBe(8);
    expect(at("space/scale", "p-[7px]")?.line).toBe(9);
    expect(at("type/scale", "text-[13px]")).toBeDefined();
    expect(at("color/token-only", "bg-[#fff]")).toBeDefined();
    expect(at("copy/no-emdash", "—")?.line).toBe(8);
    expect(vs).toHaveLength(8);
  });

  it("주석 예외는 적용되고, script 와 주석 안은 보지 않는다", () => {
    expect(at("color/token-only", "#00ff00")).toBeUndefined();
    expect(vs.some((v) => v.line === 10 || v.line === 11)).toBe(false);
  });

  it("자동 수정이 원문 위치에 맞게 적용되고, 색이 먼 것은 제안으로 남는다", () => {
    const r = fixSource("a.html", html);
    // bg-[#fff] 위의 글자색을 몰라서 테마 토큰으로는 바꾸지 않아요
    expect(r.remaining.map((v) => v.snippet).sort()).toEqual(["#123456", "#ff0000", "bg-[#fff]"]);
    expect(r.text).toContain('style="padding: 8px; color: #123456">송금, 확인</p>');
    expect(r.text).toContain('class="p-2 text-[14px] bg-[#fff]"');
    expect(r.text).toContain("color: #ff0000; font-size: var(--text-xs);");
    expect(r.text).toContain("background: #00ff00;");
    expect(r.text).toContain("<script>const s = '<p style=\"padding:7px\">';</script>");
  });

  it("홑따옴표 속성과 값 없는 속성도 위치가 맞다", () => {
    const src = "<input disabled class='p-[7px]' style='margin:7px'>";
    const r = fixSource("b.html", src);
    expect(r.text).toBe("<input disabled class='p-2' style='margin:8px'>");
  });

  it("ds-allow-file 주석으로 파일 전체를 끌 수 있다", () => {
    expect(lintSource("c.html", '<!-- ds-allow-file space/scale: 시연 -->\n<p style="padding:7px">x</p>')).toHaveLength(0);
  });
});
