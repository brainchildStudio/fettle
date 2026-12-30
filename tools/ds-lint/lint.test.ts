import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RULES, RULE_IDS } from "../../rules/rules.ts";
import { DEFAULT_CONFIG, fixSource, lintSource, matchesAny } from "./lint.ts";

const EM = String.fromCharCode(0x2014);
const lint = (src: string, file = "src/x.tsx") => lintSource(file, src, DEFAULT_CONFIG);
const ids = (src: string, file?: string) => lint(src, file).map((v) => v.ruleId);
const fix = (src: string, file = "src/x.tsx") => fixSource(file, src, DEFAULT_CONFIG).text;

describe("규칙 원천", () => {
  it("규칙마다 이유, 좋은 예, 나쁜 예가 있어요", () => {
    expect(RULES.length).toBeGreaterThanOrEqual(10);
    for (const r of RULES) {
      expect(r.why.length, r.id).toBeGreaterThan(5);
      expect(r.good.length, r.id).toBeGreaterThan(0);
      expect(r.bad.length, r.id).toBeGreaterThan(0);
    }
  });
  it("검사기가 내는 규칙 번호는 모두 원천에 있어요", () => {
    const out = lint(`<button className="h-8 text-[13px] p-[13px]" style={{ color: "#999", background: "#fff" }}>확인하기</button>`);
    for (const v of out) expect(RULE_IDS).toContain(v.ruleId);
  });
});

describe("color/token-only", () => {
  it("hex 를 가장 가까운 토큰으로 고쳐요", () => {
    const src = `export const a = <div style={{ color: "#111111" }} />;`;
    expect(ids(src)).toContain("color/token-only");
    expect(fix(src)).toContain("var(--text-default)");
  });
  it("멀리 떨어진 색은 자동으로 고치지 않아요", () => {
    const v = lint(`export const a = <div style={{ background: "#2b6cff" }} />;`).find((x) => x.ruleId === "color/token-only");
    expect(v).toBeDefined();
    expect(v?.fix).toBeUndefined();
  });
  it("ds-decor 주석이 붙은 줄은 건너뛰어요", () => {
    const src = `// ds-decor: 장식 그라데이션\nexport const a = <div style={{ background: "linear-gradient(#ff0000, #00ff00)" }} />;`;
    expect(ids(src)).not.toContain("color/token-only");
  });
  it("Tailwind 대괄호 색도 잡아요", () => {
    expect(ids(`export const a = <p className="text-[#999999]">가</p>;`)).toContain("color/token-only");
  });
});

describe("type/scale", () => {
  it("13px 는 가까운 단계로, 9px 아래는 오류로 알려요", () => {
    expect(fix(`export const a = <p style={{ fontSize: 13 }}>가</p>;`)).toContain("fontSize: 14");
    expect(fix(`export const a = <p className="text-[13px]">가</p>;`)).toContain("text-[14px]");
    expect(ids(`export const a = <p className="text-[8px]">가</p>;`)).toContain("type/scale");
  });
  it("단계에 있는 크기는 통과해요", () => {
    expect(ids(`export const a = <p className="text-[14px] text-sm">가</p>;`)).not.toContain("type/scale");
  });
  it("CSS 도 잡아요", () => {
    expect(ids(`.a { font-size: 15px; }`, "src/a.css")).toContain("type/scale");
  });
});

describe("space/scale", () => {
  it("4의 배수가 아니면 반올림해요", () => {
    expect(fix(`export const a = <div style={{ padding: "13px", gap: 6 }} />;`)).toContain(`padding: "12px"`);
    expect(fix(`export const a = <div className="p-[13px] mt-1.5" />;`)).toContain("p-3");
  });
  it("4의 배수는 통과해요", () => {
    expect(ids(`export const a = <div className="p-4 gap-[8px]" style={{ margin: "4px 12px" }} />;`)).not.toContain("space/scale");
  });
});

describe("touch/min-44", () => {
  it("높이가 44 아래인 버튼을 잡아요", () => {
    expect(ids(`export const a = <button className="h-8">가기</button>;`)).toContain("touch/min-44");
    expect(ids(`export const a = <button style={{ height: 36 }}>가기</button>;`)).toContain("touch/min-44");
  });
  it("hit-44 나 44 이상은 통과해요", () => {
    expect(ids(`export const a = <button className="h-8 hit-44 relative">가기</button>;`)).not.toContain("touch/min-44");
    expect(ids(`export const a = <button className="h-11">가기</button>;`)).not.toContain("touch/min-44");
  });
  it("높이가 정해지지 않은 요소는 건드리지 않아요", () => {
    expect(ids(`export const a = <button className="min-h-0 h-full">가기</button>;`)).not.toContain("touch/min-44");
  });
  it("CSS 의 누르는 요소를 잡고 ::after 로 넓힌 것은 통과해요", () => {
    expect(ids(`.go { cursor: pointer; height: 32px; }`, "src/a.css")).toContain("touch/min-44");
    expect(ids(`.go { cursor: pointer; height: 32px; position: relative; }\n.go::after { content: ""; position: absolute; height: 44px; }`, "src/a.css")).not.toContain("touch/min-44");
  });
});

describe("contrast/aa", () => {
  it("대비가 4.5:1 아래인 글자와 바탕을 잡아요", () => {
    const v = lint(`export const a = <p style={{ color: "#bbbbbb", background: "#ffffff" }}>가</p>;`).find((x) => x.ruleId === "contrast/aa");
    expect(v?.message).toContain("1.92");
  });
  it("토큰 쌍은 두 모드 모두에서 재요", () => {
    expect(ids(`export const a = <p className="text-heading bg-canvas">가</p>;`)).not.toContain("contrast/aa");
  });
});

describe("number/tabular", () => {
  it("바뀌는 숫자에 tabular 를 더해요", () => {
    const src = `export const a = (n: number) => <div className="text-lg">{n.toLocaleString("ko-KR")}원</div>;`;
    expect(ids(src)).toContain("number/tabular");
    expect(fix(src)).toContain("tabular");
  });
  it("이미 tabular 이면 통과해요", () => {
    expect(ids(`export const a = (n: number) => <div className="tabular">{n.toLocaleString("ko-KR")}</div>;`)).not.toContain("number/tabular");
  });
});

describe("copy", () => {
  it("버튼 문구 「확인하기」를 「확인」으로 고쳐요", () => {
    expect(fix(`export const a = <button>확인하기</button>;`)).toContain(">확인</button>");
    expect(fix(`export const a = <Button>송금하기</Button>;`)).toContain(">송금</Button>");
  });
  it("em-dash 를 쉼표로 고쳐요", () => {
    const src = `export const a = <p>안내${EM}잠시 뒤에 다시 시도해요</p>;`;
    expect(ids(src)).toContain("copy/no-emdash");
    expect(fix(src)).not.toContain(EM);
  });
  it("해요체가 아닌 설명 문장은 고칠 방법을 알려 줘요", () => {
    const v = lint(`export const a = <p>취소할 수 없습니다.</p>;`).find((x) => x.ruleId === "copy/haeyo");
    expect(v).toBeDefined();
    expect(v?.fix).toBeUndefined();
  });
});

describe("a11y/label", () => {
  it("이름 없는 아이콘 버튼과 입력창을 잡아요", () => {
    expect(ids(`export const a = <button><svg /></button>;`)).toContain("a11y/label");
    expect(ids(`export const a = <input placeholder="메모" />;`)).toContain("a11y/label");
  });
  it("aria-label 이나 label 안의 입력창은 통과해요", () => {
    expect(ids(`export const a = <button aria-label="닫기"><svg /></button>;`)).not.toContain("a11y/label");
    expect(ids(`export const a = <label>메모<input /></label>;`)).not.toContain("a11y/label");
  });
});

describe("억제 주석", () => {
  it("ds-allow 는 사유와 함께 한 줄을 건너뛰어요", () => {
    const src = `// ds-allow type/scale: 시안 맞춤\nexport const a = <p className="text-[13px]">가</p>;`;
    expect(ids(src)).not.toContain("type/scale");
  });
  it("ds-allow-file 은 파일 전체에 적용돼요", () => {
    const src = `/* ds-allow-file type/scale */\nexport const a = <p className="text-[13px]">가</p>;`;
    expect(ids(src)).not.toContain("type/scale");
  });
});

describe("fixtures/transfer-confirm", () => {
  const read = (f: string) => readFileSync(new URL(`../../fixtures/${f}`, import.meta.url), "utf8");
  const count = (f: string) => lintSource(`fixtures/${f}`, read(f), DEFAULT_CONFIG);
  it("원본은 위반이 많고 --fix 는 자동 수정 가능한 것만 고쳐요", () => {
    const before = count("transfer-confirm.before.tsx");
    const fixed = fixSource("fixtures/transfer-confirm.before.tsx", read("transfer-confirm.before.tsx"), DEFAULT_CONFIG);
    expect(before.length).toBeGreaterThanOrEqual(30);
    expect(fixed.remaining.length).toBeGreaterThan(0);
    expect(fixed.remaining.length).toBeLessThan(before.length);
    expect(fixed.remaining.every((v) => !v.fix)).toBe(true);
  });
  it("저장된 after 파일은 --fix 결과와 같아요", () => {
    const fixed = fixSource("fixtures/transfer-confirm.before.tsx", read("transfer-confirm.before.tsx"), DEFAULT_CONFIG).text;
    const stored = read("transfer-confirm.after.tsx");
    const norm = (s: string) => s.split("\n").slice(1).join("\n").replace(/TransferConfirm(Before|After)/, "X");
    expect(norm(stored)).toBe(norm(fixed));
  });
  it("손으로 고친 final 은 위반이 0건이에요", () => {
    expect(count("transfer-confirm.final.tsx")).toHaveLength(0);
  });
});

describe("--fix 안전", () => {
  it("고친 결과를 다시 검사하면 자동 수정 가능한 위반이 없어요", () => {
    const src = `export const a = <div className="p-[13px] text-[13px]" style={{ color: "#111111", gap: 6 }}><button>확인하기</button></div>;`;
    const out = fixSource("src/x.tsx", src, DEFAULT_CONFIG);
    expect(out.remaining.filter((v) => v.fix)).toHaveLength(0);
  });

  const card = (ink: string) => `export const a = <div style={{ color: "${ink}" }}><div style={{ background: "#ffffff" }}><p>이서아</p></div></div>;`;

  it("바탕만 토큰이 되면 물려받은 글자색이 안 보이는 수정은 「제안만」이에요", () => {
    const src = card("#222222");
    const bg = lintSource("src/x.tsx", src, DEFAULT_CONFIG).find((v) => v.snippet === "#ffffff")!;
    expect(bg.fix).toBeUndefined();
    expect(bg.suggest).toBe(true);
    expect(bg.how).toContain("글자색과 바탕을 함께 바꿔요");
    expect(fix(src)).toBe(src);
  });

  it("글자색도 함께 토큰이 되면 둘 다 고쳐요", () => {
    const out = fix(card("#111111"));
    expect(out).toContain("var(--text-default)");
    expect(out).toContain("var(--surface-");
  });

  it("CSS 와 HTML 에서도 남는 글자색을 가리는 바탕은 고치지 않아요", () => {
    const css = "body { color: #222222; }\n.card { background: #ffffff; }\n";
    expect(fix(css, "src/a.css")).toBe(css);
    expect(fix(".card { color: #111111; background: #ffffff; }\n", "src/a.css")).toContain("var(--surface-");
    const html = `<body style="color: #222222"><div style="background: #ffffff">이서아</div></body>`;
    expect(fix(html, "src/a.html")).toContain("background: #ffffff");
  });

  it("예시 화면은 --fix 뒤에 새 대비 오류가 없고 이름 줄의 바탕이 그대로예요", () => {
    const text = readFileSync(new URL("../../fixtures/transfer-confirm.before.tsx", import.meta.url), "utf8");
    const contrast = (vs: ReturnType<typeof lintSource>) => vs.filter((v) => v.ruleId === "contrast/aa").map((v) => v.line);
    const r = fixSource("fixtures/transfer-confirm.before.tsx", text, DEFAULT_CONFIG);
    const before = contrast(lintSource("fixtures/transfer-confirm.before.tsx", text, DEFAULT_CONFIG));
    expect(contrast(r.remaining).filter((line) => !before.includes(line))).toEqual([]);
    expect(r.text).toContain(`background: "#ffffff", borderRadius: 14`);
  });
});

describe("제외 경로 패턴", () => {
  it("** 는 폴더가 몇 겹이어도 맞아요", () => {
    expect(matchesAny("src/harness/data.generated.ts", ["**/*.generated.ts"])).toBe(true);
    expect(matchesAny("a.generated.ts", ["**/*.generated.ts"])).toBe(true);
    expect(matchesAny("src/tokens/ui/x.tsx", ["src/tokens/**"])).toBe(true);
    expect(matchesAny("src/ui/x.tsx", ["src/tokens/**"])).toBe(false);
  });
});
