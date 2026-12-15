import { describe, expect, it } from "vitest";
import { parseSync } from "oxc-parser";
import * as core from "../../../tools/ds-lint/core.ts";
import { host } from "../../../tools/ds-lint/host.ts";
import { check, EXAMPLES, exampleOf, fix, kindOf, mark, pairOf, byRule } from "./engine";

// 브라우저와 같은 구성: 코어에 파서만 꽂아요(Node 파일 읽기 없음). Node 검사와의 대조는 scripts/check-lane.mjs 가 해요
host.parse = parseSync as never;

const cfg = { tone: "haeyo" as const, off: [] as string[] };

describe("검사 작업대 계산", () => {
  it("예시 송금 확인 화면이 42 → 18 → 0 이에요", () => {
    const b = check(core, EXAMPLES.before.text, cfg);
    expect(b.violations).toHaveLength(42);
    const f = fix(core, b.text, cfg);
    const a = check(core, f.text, cfg);
    expect(a.violations).toHaveLength(18);
    expect(check(core, EXAMPLES.final.text, cfg).violations).toHaveLength(0);
  });

  it("자동 수정 결과가 after 예시와 같아서 화면으로 그려져요", () => {
    const f = fix(core, EXAMPLES.before.text, cfg);
    expect(exampleOf(f.text)).toBe("after");
  });

  it("예시를 알아보고 파일 종류를 가려요", () => {
    expect(exampleOf(EXAMPLES.before.text + "\n")).toBe("before");
    expect(exampleOf("const a = 1")).toBeNull();
    expect(kindOf("<div>hi</div>")).toBe("html");
    expect(kindOf("export const A = () => <div />;")).toBe("tsx");
  });

  it("핀은 요소마다 하나, 번호는 1부터 이어져요", () => {
    const r = check(core, EXAMPLES.before.text, cfg);
    const m = mark(r.text, r.violations, true);
    expect(m.pins.length).toBeGreaterThan(5);
    expect(m.pins.every((p, i) => p.n === i + 1 && p.el >= 0)).toBe(true);
    expect(m.items.every((x) => x.n >= 1)).toBe(true);
    expect(byRule(m).reduce((s, g) => s + g.items.length, 0)).toBe(42);
  });

  it("고칠 수 있는 위반은 실제 전후를 보여 줘요", () => {
    const r = check(core, EXAMPLES.before.text, cfg);
    const v = r.violations.find((x) => x.fix)!;
    const p = pairOf(r.text, v);
    expect(p.real).toBe(true);
    expect(p.after).not.toBe(p.before);
  });

  it("규칙을 끄면 그 위반이 빠지고, 합쇼체를 고르면 어조 규칙이 바뀌어요", () => {
    const off = check(core, EXAMPLES.before.text, { tone: "haeyo", off: ["color/token-only"] });
    expect(off.violations.some((v) => v.ruleId === "color/token-only")).toBe(false);
    const hap = check(core, EXAMPLES.before.text, { tone: "hapsyo", off: [] });
    expect(hap.violations.some((v) => v.ruleId === "copy/haeyo")).toBe(false);
  });
});
