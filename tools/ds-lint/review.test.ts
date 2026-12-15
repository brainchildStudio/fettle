// 디자이너 검토에서 나온 오탐과 안내 문구를 지키는 시험. 토큰 CSS 가 있는 앱 프로젝트를 만들어 돌려요.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { quoteHead } from "./detect.ts";
import { fixSource, lintSource, loadConfig, scopedConfig } from "./lint.ts";
import { sameFamily } from "./palette.ts";
import { runLintCli } from "./run.ts";

const project = (files: Record<string, string>, config?: object) => {
  const root = mkdtempSync(join(tmpdir(), "ds-review-"));
  const all = { "package.json": '{"name":"rev"}', ...files };
  for (const [f, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
  if (config) writeFileSync(join(root, "ds-lint.config.json"), JSON.stringify(config));
  return root;
};
const lint = (root: string, file: string) => lintSource(file, readFileSync(join(root, file), "utf8"), loadConfig(root));
const fix = (root: string, file: string) => fixSource(file, readFileSync(join(root, file), "utf8"), loadConfig(root));
const colors = (root: string, file: string) => lint(root, file).filter((v) => v.ruleId === "color/token-only");

const TOKENS = ":root{--brand:#3366cc;--card:#ffffff;--bg:#f5f4ef;--ink:#222222;--paper:#242424;--line:#e2e2e0;--accent:#c06a78;--text-sm:14px}";

describe("자기 자신을 가리키는 변수", () => {
  it("--card: #fff 를 var(--card) 로 바꾸지 않아요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": ".d { --card: #ffffff; color: #ffffff; }\n" });
    const r = fix(root, "src/a.css");
    expect(r.text).toContain("--card: #ffffff;");
    expect(r.text).not.toMatch(/--card:\s*var\(--card\)/);
    expect(r.text).toContain("color: var(--card)");
  });

  it("다른 이름의 변수 선언은 값만 알려 주고 고치지는 않아요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": ".d { --mine: #fefefe; }\n" });
    const r = fix(root, "src/a.css");
    expect(r.text).toContain("--mine: #fefefe;");
    expect(r.applied).toHaveLength(0);
  });
});

describe("색 거리 단계와 색상", () => {
  const one = (color: string) => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": `.a { color: ${color}; }\n` });
    return { root, v: colors(root, "src/a.css")[0], fixed: fix(root, "src/a.css").text };
  };
  it("0.05 이하는 자동으로 고쳐요", () => {
    const { v, fixed } = one("#4575d6");
    expect(v.fix).toBeDefined();
    expect(v.how).toContain("눈으로는 거의 같아요");
    expect(fixed).toContain("color: var(--brand)");
  });
  it("0.05 에서 0.10 사이는 제안만 하고 고치지 않아요", () => {
    const { v, fixed } = one("#5580d8");
    expect(v.fix).toBeUndefined();
    expect(v.suggest).toBe(true);
    expect(v.how).toContain("조금 달라 보여요. 확인 뒤 바꿔요.");
    expect(fixed).toContain("color: #5580d8");
  });
  it("0.10 넘게 다르면 알리기만 해요", () => {
    const { v, fixed } = one("#00a000");
    expect(v.fix).toBeUndefined();
    expect(v.how).toContain("달라 보여서 자동으로 바꾸지 않아요.");
    expect(v.message).not.toMatch(/거리|0\.\d/);
    expect(fixed).toContain("color: #00a000");
  });
  it("채도가 있는 색은 거리가 가까워도 색상이 15도 넘게 다르면 제안만 해요", () => {
    expect(sameFamily("#c06a78", "#c0725f")).toBe(false);
    expect(sameFamily("#e8456b", "#e0507a")).toBe(true);
    const { v, fixed } = one("#c0725f");
    expect(v.fix).toBeUndefined();
    expect(v.suggest).toBe(true);
    expect(fixed).toContain("color: #c0725f");
  });
  it("문구는 정해진 말투를 써요", () => {
    const { v } = one("#3a6fd0");
    expect(v.message).toBe("토큰에 없는 색 #3a6fd0 를 직접 썼어요");
    expect(v.how).toBe("var(--brand)(#3366cc)로 바꿔요. 눈으로는 거의 같아요.");
  });
});

describe("그라데이션", () => {
  it("앱 토큰 모드에서도 그라데이션 안의 색은 고치지 않아요", () => {
    const root = project({
      "src/tokens.css": TOKENS,
      "src/a.css": ".g { background: linear-gradient(170deg, #ffffff 0%, #f5f4ef 100%); }\n",
      "src/B.tsx": 'export const B = () => <div style={{ background: "linear-gradient(#ffffff, #f5f4ef)" }}>x</div>;\n',
    });
    for (const f of ["src/a.css", "src/B.tsx"]) {
      expect(colors(root, f).length).toBeGreaterThan(0);
      const r = fix(root, f);
      expect(r.applied, f).toHaveLength(0);
      expect(r.text).toContain("#ffffff");
    }
    expect(colors(root, "src/a.css")[0].how).toContain("ds-decor");
  });
});

describe("같은 파일에서 한 토큰으로 모이는 색", () => {
  it("서로 다른 색이 한 토큰으로 모이면 같은 색만 고치고 나머지는 알려요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": ".a { color: #3366cc; }\n.b { color: #3a6fd0; }\n" });
    const r = fix(root, "src/a.css");
    expect(r.text).toContain(".a { color: var(--brand); }");
    expect(r.text).toContain(".b { color: #3a6fd0; }");
    const left = r.remaining.find((v) => v.snippet === "#3a6fd0")!;
    expect(left.how).toContain("같은 파일의 다른 색");
  });
});

describe("파일마다 기준 토큰", () => {
  const files = {
    "src/index.css": ":root{--brand:#ff0000;--bg:#ffffff;--ink:#111111}",
    "src/green.css": ":root{--brand:#00aa00;--bg:#ffffff;--ink:#111111}",
    "src/a.tsx": '/* ds-tokens: src/index.css */\nexport const A = () => <p style={{ color: "#ff0000" }}>x</p>;\n',
    "src/b.tsx": '/* ds-tokens: src/green.css */\nexport const B = () => <p style={{ color: "#ff0000" }}>x</p>;\n',
    "src/green/c.tsx": 'export const C = () => <p style={{ color: "#00aa00" }}>x</p>;\n',
    "src/d.tsx": 'export const D = () => <p style={{ color: "#00aa00" }}>x</p>;\n',
  };
  it("파일 맨 위 ds-tokens 주석이 그 파일의 기준을 정해요", () => {
    const root = project(files);
    expect(colors(root, "src/a.tsx")).toHaveLength(1);
    expect(colors(root, "src/a.tsx")[0].how).toContain("var(--brand)");
    expect(colors(root, "src/b.tsx")[0].how).not.toContain("(#ff0000)로 바꿔요");
  });
  it("tokenScopes 의 files 패턴으로도 정해요", () => {
    const root = project(files, { tokenScopes: [{ files: ["src/green/**"], tokensCss: ["src/green.css"] }] });
    expect(colors(root, "src/green/c.tsx")[0]?.how).toContain("var(--brand)");
    const cfg = loadConfig(root);
    expect(scopedConfig("src/green/c.tsx", cfg).baseline?.files).toEqual(["src/green.css"]);
    expect(scopedConfig("src/d.tsx", cfg).baseline?.files).toEqual(cfg.baseline?.files);
  });
});

describe("대비 안내", () => {
  const css = (body: string) => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": body });
    return lint(root, "src/a.css").filter((v) => v.ruleId === "contrast/aa");
  };
  it("글자가 이미 흰색이면 바탕을 어둡게 하라고 하고 통과하는 값을 보여요", () => {
    const [v] = css(".w { color: #fff; background: #e8456b; }\n");
    expect(v.message).toBe("흰 글자(#fff)와 바탕 #e8456b 의 대비가 3.82:1 로 기준 4.5:1 에 못 미쳐요");
    expect(v.how).toMatch(/^글자가 이미 가장 밝아서 바탕을 어둡게 해요\(#[0-9a-f]{6} 쯤, (4\.[5-9]\d|[5-9]\.\d\d):1\)/);
  });
  it("큰 글자(24px 이상)는 3:1 이면 통과해요", () => {
    expect(css(".w { color: #fff; background: #e8456b; font-size: 28px; }\n")).toHaveLength(0);
    expect(css(".w { color: #fff; background: #e8456b; font-size: 18px; font-weight: 700; }\n")).toHaveLength(1);
    expect(css(".w { color: #fff; background: #e8456b; font-size: 19px; font-weight: 700; }\n")).toHaveLength(0);
  });
  it("프로젝트에 없는 --text-muted 를 대신 말하지 않고, 있는 글자 토큰을 골라요", () => {
    const [v] = css(".w { color: #aaaaaa; background: #ffffff; }\n");
    expect(v.how).not.toContain("--text-muted");
    expect(v.how).toContain("var(--ink)");
  });
});

describe("쓰임 이름으로 토큰 고르기", () => {
  it("color 는 글자 토큰, background 는 바탕 토큰을 먼저 봐요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": ".a { color: #232323; }\n.b { background: #232323; }\n" });
    const r = fix(root, "src/a.css");
    expect(r.text).toContain(".a { color: var(--ink); }");
    expect(r.text).toContain(".b { background: var(--paper); }");
  });
  it("border 는 선 토큰을 먼저 봐요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": ".a { border: 1px solid #e3e3e1; }\n" });
    expect(fix(root, "src/a.css").text).toContain("border: 1px solid var(--line)");
  });
});

describe("투명도가 든 색", () => {
  const T = `${TOKENS.slice(0, -1)};--ink-rgb: 34 34 34}`;
  it("채널 변수가 있으면 그걸로 쓰라고 해요(설정 없이 알아내요)", () => {
    const root = project({ "src/tokens.css": T, "src/a.css": ".a { color: rgba(34,34,34,.5); }\n" });
    const [v] = colors(root, "src/a.css");
    expect(v.how).toContain("투명도가 든 색 rgba(34,34,34,.5)는 rgb(var(--ink-rgb) / .5)로 써요.");
    expect(fix(root, "src/a.css").text).toContain("rgb(var(--ink-rgb) / .5)");
  });
  it("채널 변수가 없으면 없는 토큰 이름을 대지 않고 만드는 법을 알려요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": ".a { color: rgba(34,34,34,.5); }\n" });
    const [v] = colors(root, "src/a.css");
    expect(v.how).toContain("채널 변수(예: --ink-rgb: 16 19 26)");
    expect(v.how).toContain("// ds-decor: 사유");
    expect(v.how).not.toContain("--scrim");
  });
});

describe("터치 높이 어림", () => {
  it("height 가 없으면 위아래 여백과 글자 크기 x 줄 높이로 재요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": "button { padding: 8px 12px; font-size: 14px; }\n" });
    const [v] = lint(root, "src/a.css").filter((x) => x.ruleId === "touch/min-44");
    expect(v.message).toBe("버튼 높이가 약 33px 라 손가락으로 누르기 어려워요");
    expect(v.how).toContain("44px 이상으로 키우거나, 보이는 크기는 두고 ::after 로 누르는 영역만 44px 로 넓혀요.");
    expect(v.how).toContain("ruleScopes");
    expect(v.how).not.toContain("min-h-11");
  });
  it("여백이나 글자 크기 중 하나라도 없으면 어림하지 않아요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": "button { padding: 8px 12px; }\n" });
    expect(lint(root, "src/a.css").filter((x) => x.ruleId === "touch/min-44")).toHaveLength(0);
  });
  it("높이가 적혀 있으면 그 값을 써요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": "button { height: 32px; padding: 8px 12px; font-size: 14px; }\n" });
    const [v] = lint(root, "src/a.css").filter((x) => x.ruleId === "touch/min-44");
    expect(v.message).toBe("버튼 높이가 32px 라 손가락으로 누르기 어려워요");
  });
});

describe("문장 따오기", () => {
  it("앞에서 30자까지, 낱말 중간에서는 자르지 않아요", () => {
    expect(quoteHead("짧은 문장이에요")).toBe("짧은 문장이에요");
    const long = "이 문장은 서른 글자를 훌쩍 넘기기 때문에 중간에서 잘라서 보여 주어야 해요 그래서 길어요";
    const head = quoteHead(long);
    expect(head.length).toBeLessThanOrEqual(31);
    expect(long.startsWith(head.replace(/…$/, ""))).toBe(true);
    expect(long.charAt(head.replace(/…$/, "").length)).toMatch(/\s/);
  });
});

describe("기준 줄의 켜진 규칙", () => {
  it("켜진 규칙과 꺼진 규칙을 이유와 함께 보여요", () => {
    const root = project({ "src/tokens.css": TOKENS });
    const line = loadConfig(root).baseline!.line;
    expect(line).toContain("켜짐: 색, 대비, 터치");
    expect(line).toContain("꺼짐: 간격(간격 변수 없음)");
  });
});

describe("요약 줄", () => {
  it("오류와 경고를 한글로 적어요", () => {
    const root = project({ "src/tokens.css": TOKENS, "src/a.css": ".a { color: #4575d6; }\n" });
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      runLintCli(["--root", root]);
      const out = log.mock.calls.map((c) => String(c[0])).join("\n");
      expect(out).toMatch(/\(오류 \d+, 경고 \d+\)/);
      expect(out).not.toMatch(/error \d+, warn/);
      expect(out).toContain("[자동 수정]");
    } finally {
      log.mockRestore();
    }
  });
});
