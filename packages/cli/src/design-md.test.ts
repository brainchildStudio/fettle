import { describe, expect, it } from "vitest";
import { frontMatterLists, GENERATED_MARK, parseOmd, plain, renderCss } from "./design-md.ts";
import { DUNE, FERN, NO_FRONT_MATTER, ONE_COLOR, PEBBLE, QUILL } from "./design-md.fixtures.test-util.ts";

const tokens = (md: string) => {
  const r = parseOmd(md);
  if (!r.ok) throw new Error(`parse failed: ${r.reason}`);
  return r.tokens;
};
const css = (md: string, skip: string[] = []) => renderCss(tokens(md), { from: "test", date: "2026-01-01", cli: "fettle" }, new Set(skip)).css;

describe("parseOmd", () => {
  it("머리말이 없거나 색이 모자라면 이유를 돌려줘요", () => {
    expect(parseOmd(NO_FRONT_MATTER)).toEqual({ ok: false, reason: "no-front-matter" });
    expect(parseOmd(ONE_COLOR)).toEqual({ ok: false, reason: "few-colors" });
    expect(parseOmd("---\ncolors:\n  a: '#111111'\n  b: '#222222'\n---\n")).toEqual({ ok: false, reason: "no-name" });
  });

  it("색 이름을 --color-* 로 맞추고, 겹치면 번호를 붙여요", () => {
    const c = css(PEBBLE);
    expect(c).toContain("--color-primary-hover: #2559c4;");
    expect(c).toContain("--color-brand-alt: var(--color-primary);");
    expect(c).toContain("--color-base-gray-900: #111318;");
    expect(c).toContain("--color-base-gray-900-2: #121418;");
    expect(tokens(PEBBLE).renamed.length).toBe(1);
  });

  it("투명한 색은 넣지 않고 세어 둬요", () => {
    expect(css(PEBBLE)).not.toContain("shade");
    expect(tokens(PEBBLE).skippedColors).toBe(1);
  });

  it("글자 단계와 간격 단위를 구해요", () => {
    const t = tokens(PEBBLE);
    expect(t.typeScale).toEqual([12, 14, 16, 18, 22]);
    expect(t.spaceStep).toBe(4);
  });

  it("글자 크기가 3개 미만이면 typeScale 을 만들지 않아요", () => {
    expect(tokens(QUILL).typeScale).toBeUndefined();
  });

  it("비워 둔 간격 칸은 짐작하지 않아요", () => {
    const t = tokens(QUILL);
    expect(t.spacing).toBe(0);
    expect(t.spaceStep).toBeUndefined();
    expect(t.omitted.find((o) => o.section === "spacing")?.reason).toContain("No verified");
    expect(css(QUILL)).not.toContain("--space-");
  });

  it("간격 최대공약수가 1 이면 spaceStep 이 없어요", () => {
    const t = tokens(DUNE);
    expect(t.spaceGcd).toBe(1);
    expect(t.spaceStep).toBeUndefined();
  });

  it("rem 반경은 px 로 바꾸고 원래 값을 주석으로 남겨요", () => {
    const c = css(PEBBLE);
    expect(c).toContain("--radius-md: 8px; /* 0.5rem */");
    expect(c).toContain("--radius-full: 9999px; /* 알약 */");
  });

  it("글꼴: 재배포 권리를 모르면 대체 글꼴을 뒤에 두고 파일은 만들지 않아요", () => {
    const f = tokens(PEBBLE).fonts.find((x) => x.brand === "Pebble Sans")!;
    expect(f.redistributable).toBe(false);
    expect(f.substitutes).toEqual(["IBM Plex Sans"]);
    expect(css(PEBBLE)).toContain('--font-sans: "Pebble Sans", "IBM Plex Sans", sans-serif;');
    expect(tokens(FERN).fonts[0].redistributable).toBe(true);
  });

  it("글자와 바탕 대비가 4.5:1 에 못 미치는 짝을 찾아요", () => {
    const g = tokens(PEBBLE).gaps;
    expect(g.length).toBeGreaterThan(0);
    expect(g[0].ratio).toBeLessThan(4.5);
    expect(tokens(QUILL).gaps).toEqual([]);
  });

  it("원문 색은 그대로, 3자리 hex 는 6자리로 펴요", () => {
    const md = "---\nname: Tiny\ncolors:\n  a: '#fff'\n  b: '#0A0B0C'\n---\n";
    const c = css(md);
    expect(c).toContain("--color-a: #ffffff;");
    expect(c).toContain("--color-b: #0a0b0c;");
  });
});

describe("renderCss", () => {
  it("생성 표시와 출처, 상표 안내를 머리에 달아요", () => {
    const c = css(PEBBLE);
    expect(c.startsWith("/*")).toBe(true);
    expect(c).toContain(GENERATED_MARK);
    expect(c).toContain("출처: test");
    expect(c).toContain("받은 날: 2026-01-01");
    expect(c).toContain("디자인과 로고는 Pebble 의 것");
  });

  it("글꼴 파일을 받는 코드와 em-dash 가 없어요", () => {
    for (const md of [PEBBLE, QUILL, DUNE, FERN]) {
      const c = css(md);
      expect(c).not.toContain("@font-face");
      expect(c).not.toContain("url(");
      expect(c).not.toContain(String.fromCharCode(0x2014));
    }
  });

  it("건너뛰라고 한 이름은 빼고 돌려줘요", () => {
    const r = renderCss(tokens(PEBBLE), { from: "t", date: "2026-01-01", cli: "fettle" }, new Set(["--color-primary"]));
    expect(r.skipped).toEqual(["--color-primary"]);
    expect(r.css).not.toMatch(/--color-primary:/);
  });

  it("파일에서 온 글에 주석을 닫는 글자나 줄바꿈이 있어도 CSS 가 깨지지 않아요", () => {
    const md = "---\nname: 'Evil */ body{display:none} /*'\ncolors:\n  a: '#111111'\n  b: '#222222'\n---\n";
    const c = css(md);
    expect(c.split("*/").length - 1).toBe(1);
    expect(c).not.toContain("body{display:none}\n");
  });
});

describe("frontMatterLists / plain", () => {
  it("목록과 이어지는 줄을 모아요", () => {
    const m = frontMatterLists(PEBBLE);
    expect(m.get("omitted")?.[0]).toMatchObject({ section: "components" });
    expect(m.get("fonts.safeDefaults.hangul")).toEqual(["Noto Sans KR"]);
  });

  it("plain 은 em-dash 와 주석 끝을 없애요", () => {
    expect(plain(`a${String.fromCharCode(0x2014)}b */`)).toBe("a-b * /");
  });
});
