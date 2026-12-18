import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { collectFiles, fixPaths, lintPaths, loadConfig } from "../../../tools/ds-lint/lint.ts";
import { cleanDesignMd, NOTICE, parseImportArgs, runImport, similarIds, USER_AGENT } from "./import.ts";
import { DUNE, FERN, NO_FRONT_MATTER, PEBBLE, QUILL, fakeFetch } from "./design-md.fixtures.test-util.ts";
import { APP, project } from "./helpers.test-util.ts";

const EM = String.fromCharCode(0x2014);
const NET = fakeFetch({ pebble: PEBBLE, quill: QUILL, dune: DUNE, fern: FERN });
const SRC = 'export const A = () => <p style={{ color: "#4a8af4", fontSize: 22, padding: 12 }}>x</p>;\n';
const bare = () => project({ "package.json": '{"name":"x"}', "src/App.tsx": SRC });
const read = (root: string, f: string) => readFileSync(join(root, f), "utf8");
const tree = (root: string): string[] => readdirSync(root, { recursive: true }).map(String).sort();
const CSS = "src/styles/design-tokens.css";

describe("parseImportArgs", () => {
  it("id 와 옵션을 읽어요", () => {
    expect(parseImportArgs(["toss", "--dry-run", "--force", "--css", "a.css"])).toEqual({ opts: { id: "toss", dryRun: true, force: true, css: "a.css" } });
    expect(parseImportArgs(["--sync"])).toEqual({ opts: { sync: true } });
    expect(parseImportArgs(["--from", "x.md"])).toEqual({ opts: { from: "x.md" } });
  });

  it("틀린 입력은 사용법을 알려요", () => {
    for (const a of [[], ["A b"], ["../x"], ["a", "b"], ["a", "--nope"], ["a", "--css"], ["a", "--from", "--force"]]) {
      expect("error" in parseImportArgs(a)).toBe(true);
    }
  });
});

describe("cleanDesignMd", () => {
  it("꼬리말의 설치 권유 줄만 지우고 출처 줄은 남겨요", () => {
    const out = cleanDesignMd(PEBBLE);
    expect(out).not.toContain("npx oh-my-design-cli");
    expect(out).toContain("Source: https://oh-my-design.kr/design-systems/pebble");
    expect(out.endsWith("\n")).toBe(true);
  });

  it("그 모양이 아니면 건드리지 않고, BOM 과 CRLF 는 정리해요", () => {
    const odd = "---\nname: A\n---\n\nInstall tips: npx oh-my-design-cli@latest\n";
    expect(cleanDesignMd(odd)).toBe(odd);
    expect(cleanDesignMd("\uFEFF---\r\nname: A\r\n---\r\n")).toBe("---\nname: A\n---\n");
  });
});

describe("similarIds", () => {
  it("비슷한 id 를 셋까지 골라요", () => {
    expect(similarIds("pebel", ["pebble", "quill", "dune"])).toEqual(["pebble"]);
    expect(similarIds("zzzzzz", ["pebble", "quill"])).toEqual([]);
  });
});

describe("runImport", () => {
  it("[1] --dry-run 은 파일을 하나도 쓰지 않고 개수를 알려요", async () => {
    const root = bare();
    const before = tree(root);
    const r = await runImport(root, { id: "pebble", dryRun: true, fetchImpl: NET });
    expect(r.code).toBe(0);
    expect(tree(root)).toEqual(before);
    const text = r.lines.join("\n");
    expect(text).toContain("색 11개");
    expect(text).toContain("글자 단계 5개");
    expect(text).toContain("쓸 파일: DESIGN.md");
    expect(r.written).toEqual(["DESIGN.md", CSS, "ds-lint.config.json"]);
  });

  it("[2] 가져온 뒤 loadConfig 의 기준이 생성 CSS 를 가리켜요", async () => {
    const root = bare();
    const r = await runImport(root, { id: "pebble", fetchImpl: NET, now: new Date("2026-12-18") });
    expect(r.code).toBe(0);
    expect(read(root, CSS)).toContain("받은 날: 2026-12-18");
    const cfg = loadConfig(root);
    expect(cfg.tokensCss).toEqual([CSS]);
    expect(cfg.baseline?.kind).toBe("config");
    expect(cfg.baseline?.line).toContain(CSS);
    expect(cfg.baseline?.line).toContain("켜짐");
    for (const k of ["색", "대비", "터치", "간격", "글자"]) expect(cfg.baseline?.line).toContain(k);
  });

  it("[3] 토큰과 같은 hex 는 var(--color-...) 로 자동 수정돼요", async () => {
    const root = bare();
    await runImport(root, { id: "pebble", fetchImpl: NET });
    const cfg = loadConfig(root);
    const fixed = fixPaths(["src/App.tsx"], root, cfg);
    expect(fixed.applied.some((v) => v.ruleId === "color/token-only")).toBe(true);
    expect(read(root, "src/App.tsx")).toContain("color: \"var(--color-primary)\"");
    expect(fixed.remaining).toEqual([]);
  });

  it("[4] 모든 글자 크기가 typeScale 에 들어 있어요(headline 포함)", async () => {
    const root = bare();
    await runImport(root, { id: "pebble", fetchImpl: NET });
    const cfg = loadConfig(root);
    for (const px of [22, 18, 16, 14, 12]) expect(cfg.typeScale).toContain(px);
    const v = lintPaths(["src/App.tsx"], root, cfg).violations;
    expect(v.filter((x) => x.ruleId === "type/scale")).toEqual([]);
    expect(read(root, CSS)).toContain("--text-headline: 22px;");
  });

  it("[5] 간격 칸이 비어 있으면 --space-* 도 없고 space/scale 은 꺼요", async () => {
    const root = bare();
    const r = await runImport(root, { id: "quill", fetchImpl: NET });
    expect(read(root, CSS)).not.toContain("--space-");
    const cfg = JSON.parse(read(root, "ds-lint.config.json"));
    expect(cfg.spaceStep).toBeUndefined();
    expect(cfg.rules["space/scale"]).toBe("off");
    expect(r.lines.join("\n")).toContain("No verified values");
    const v = lintPaths(["src/App.tsx"], root, loadConfig(root)).violations;
    expect(v.filter((x) => x.ruleId === "space/scale")).toEqual([]);
  });

  it("[6] 간격 최대공약수가 1 이면 spaceStep 을 적지 않아요", async () => {
    const root = bare();
    const r = await runImport(root, { id: "dune", fetchImpl: NET });
    const cfg = JSON.parse(read(root, "ds-lint.config.json"));
    expect(cfg.spaceStep).toBeUndefined();
    expect(cfg.rules["space/scale"]).toBe("off");
    expect(cfg.typeScale).toEqual([12, 14, 20]);
    expect(r.lines.join("\n")).toContain("1px");
  });

  it("[7] DESIGN.md 가 이미 있으면 멈추고, --force 면 같은 내용의 .bak 을 남겨요", async () => {
    const root = project({ ...APP, "DESIGN.md": "내 문서\n" });
    const before = tree(root);
    const r = await runImport(root, { id: "pebble", fetchImpl: NET, css: "src/pebble.css" });
    expect(r.code).toBe(1);
    expect(tree(root)).toEqual(before);
    expect(read(root, "DESIGN.md")).toBe("내 문서\n");
    const f = await runImport(root, { id: "pebble", fetchImpl: NET, force: true, css: "src/pebble.css" });
    expect(f.code).toBe(0);
    expect(read(root, "DESIGN.md.bak")).toBe("내 문서\n");
    expect(read(root, "DESIGN.md")).toContain("name: Pebble");
  });

  it("[7b] --force 를 거듭해도 .bak 을 덮어쓰지 않아요", async () => {
    const root = project({ ...APP, "DESIGN.md": "내 문서\n" });
    await runImport(root, { id: "pebble", fetchImpl: NET, force: true, css: "src/p.css" });
    await runImport(root, { id: "quill", fetchImpl: NET, force: true, css: "src/p.css" });
    expect(read(root, "DESIGN.md.bak")).toBe("내 문서\n");
    expect(read(root, "DESIGN.md.bak2")).toContain("name: Pebble");
  });

  it("[8] 설정의 다른 키는 그대로 두고, 이미 정한 척도는 --force 없이는 바꾸지 않아요", async () => {
    const root = project({
      ...bare_files(),
      "ds-lint.config.json": JSON.stringify({ include: ["app"], presets: ["ko"], typeScale: [10, 20], rules: { "color/hex": "warn" } }),
    });
    const r = await runImport(root, { id: "pebble", fetchImpl: NET });
    const cfg = JSON.parse(read(root, "ds-lint.config.json"));
    expect(cfg.include).toEqual(["app"]);
    expect(cfg.presets).toEqual(["ko"]);
    expect(cfg.rules["color/hex"]).toBe("warn");
    expect(cfg.typeScale).toEqual([10, 20]);
    expect(cfg.spaceStep).toBe(4);
    expect(cfg.tokensCss).toEqual([CSS]);
    expect(r.lines.join("\n")).toContain("typeScale 가 있어서 그대로 뒀어요");
    const f = await runImport(root, { id: "pebble", fetchImpl: NET, force: true });
    expect(f.code).toBe(0);
    expect(JSON.parse(read(root, "ds-lint.config.json")).typeScale).toEqual([12, 14, 16, 18, 22]);
  });

  it("[8b] rules 에 space/scale 을 이미 적어 뒀으면 건드리지 않아요", async () => {
    const root = project({ ...bare_files(), "ds-lint.config.json": JSON.stringify({ rules: { "space/scale": "warn" } }) });
    await runImport(root, { id: "quill", fetchImpl: NET });
    expect(JSON.parse(read(root, "ds-lint.config.json")).rules["space/scale"]).toBe("warn");
  });

  it("[9] 모르는 id 는 404 전에 멈추고 비슷한 id 를 알려요", async () => {
    const root = bare();
    let hits = 0;
    const inner = NET;
    const spy = (async (u: string | URL | Request, i?: RequestInit) => {
      if (String(u).endsWith("design.md")) hits++;
      return inner(u, i);
    }) as typeof fetch;
    const r = await runImport(root, { id: "pebel", fetchImpl: spy });
    expect(r.code).toBe(1);
    expect(r.lines.join("\n")).toContain("pebble");
    expect(hits).toBe(0);
    expect(existsSync(join(root, "DESIGN.md"))).toBe(false);
  });

  it("[9b] 목록을 못 받아도 바로 받아 보고, 없으면 404 안내로 멈춰요", async () => {
    const root = bare();
    const ok = await runImport(root, { id: "quill", fetchImpl: fakeFetch({ quill: QUILL }, { llms: false }) });
    expect(ok.code).toBe(0);
    const root2 = bare();
    const no = await runImport(root2, { id: "ghost", fetchImpl: fakeFetch({ quill: QUILL }, { llms: false }) });
    expect(no.code).toBe(1);
    expect(no.lines.join("\n")).toContain("404");
  });

  it("[9c] HTML 이나 머리말 없는 글이 오면 받지 않아요", async () => {
    const root = bare();
    const r = await runImport(root, { id: "pebble", fetchImpl: fakeFetch({ pebble: PEBBLE }, { html: true }) });
    expect(r.code).toBe(1);
    expect(existsSync(join(root, "DESIGN.md"))).toBe(false);
    const r2 = await runImport(bare(), { id: "core", fetchImpl: fakeFetch({ core: NO_FRONT_MATTER }) });
    expect(r2.code).toBe(1);
  });

  it("[10] 첫 줄은 상표 안내이고, 재배포 권리를 모르는 글꼴은 경고해요", async () => {
    const root = bare();
    const r = await runImport(root, { id: "pebble", fetchImpl: NET });
    expect(r.lines[0]).toBe(NOTICE);
    expect(NOTICE).toContain("디자인과 로고는 각 회사의 것");
    const text = r.lines.join("\n");
    expect(text).toContain("재배포 권리를 확인하지 못했어요");
    expect(text).toContain("대체 글꼴(브랜드 글꼴 아님): IBM Plex Sans");
    const ok = await runImport(bare(), { id: "fern", fetchImpl: NET });
    expect(ok.lines.join("\n")).not.toContain("재배포 권리를 확인하지 못했어요");
  });

  it("[11] 생성 CSS 에 @font-face 와 url( 이 없고 글꼴 파일을 만들지 않아요", async () => {
    const root = bare();
    await runImport(root, { id: "pebble", fetchImpl: NET });
    const c = read(root, CSS);
    expect(c).not.toContain("@font-face");
    expect(c).not.toContain("url(");
    expect(tree(root).filter((f) => /\.(woff2?|ttf|otf)$/i.test(f))).toEqual([]);
  });

  it("[12] 네트워크가 실패하거나 느리면 --from 을 안내하고 아무것도 쓰지 않아요", async () => {
    const root = bare();
    const before = tree(root);
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const r = await runImport(root, { id: "pebble", fetchImpl: down });
    expect(r.code).toBe(1);
    expect(r.lines.join("\n")).toContain("--from");
    const slow = ((_u: string, i?: RequestInit) =>
      new Promise((_res, rej) => {
        if (i?.signal?.aborted) rej(new Error("timeout"));
        i?.signal?.addEventListener("abort", () => rej(new Error("timeout")));
      })) as unknown as typeof fetch;
    const s = await runImport(root, { id: "pebble", fetchImpl: slow, timeoutMs: 30 });
    expect(s.code).toBe(1);
    expect(s.lines.join("\n")).toContain("--from");
    expect(tree(root)).toEqual(before);
  });

  it("[13] 여러 견본을 돌려도 던지지 않아요", async () => {
    for (const id of ["pebble", "quill", "dune", "fern"]) {
      const r = await runImport(bare(), { id, fetchImpl: NET });
      expect(r.code).toBe(0);
    }
  });

  it("[14] 출력 어디에도 em-dash 가 없어요", async () => {
    const root = bare();
    const dry = await runImport(root, { id: "pebble", dryRun: true, fetchImpl: NET });
    const real = await runImport(root, { id: "pebble", fetchImpl: NET });
    for (const l of [...dry.lines, ...real.lines]) expect(l).not.toContain(EM);
    // DESIGN.md 는 받은 글 그대로이니 빼고, 우리가 만든 파일에는 없어요
    for (const f of [CSS, "ds-lint.config.json"]) expect(read(root, f)).not.toContain(EM);
  });

  it("--from 은 로컬 파일을 읽고 네트워크를 쓰지 않아요", async () => {
    const root = bare();
    writeFileSync(join(root, "mine.md"), PEBBLE);
    const boom = (async () => {
      throw new Error("no net");
    }) as typeof fetch;
    const r = await runImport(root, { from: "mine.md", fetchImpl: boom });
    expect(r.code).toBe(0);
    expect(read(root, CSS)).toContain("출처: 로컬 파일 mine.md");
    const miss = await runImport(root, { from: "none.md" });
    expect(miss.code).toBe(1);
  });

  it("--sync 는 DESIGN.md 만으로 다시 만들고, 두 번 돌려도 같아요", async () => {
    const root = bare();
    await runImport(root, { id: "pebble", fetchImpl: NET, now: new Date("2026-12-18") });
    const cssBefore = read(root, CSS);
    const cfgBefore = read(root, "ds-lint.config.json");
    const mdBefore = read(root, "DESIGN.md");
    const r = await runImport(root, { sync: true, now: new Date("2027-01-01") });
    expect(r.code).toBe(0);
    expect(read(root, CSS)).toBe(cssBefore);
    expect(read(root, "ds-lint.config.json")).toBe(cfgBefore);
    expect(read(root, "DESIGN.md")).toBe(mdBefore);
    // DESIGN.md 를 고치면 그대로 따라가요
    writeFileSync(join(root, "DESIGN.md"), mdBefore.replace("22px", "26px"));
    await runImport(root, { sync: true });
    expect(read(root, CSS)).toContain("--text-headline: 26px;");
    expect(JSON.parse(read(root, "ds-lint.config.json")).typeScale).toContain(26);
    expect((await runImport(bare(), { sync: true })).code).toBe(1);
  });

  it("같은 id 를 다시 받으면 바뀐 게 없어서 멈추지 않아요", async () => {
    const root = bare();
    await runImport(root, { id: "pebble", fetchImpl: NET });
    const again = await runImport(root, { id: "pebble", fetchImpl: NET });
    expect(again.code).toBe(0);
    expect(tree(root).filter((f) => f.endsWith(".bak"))).toEqual([]);
  });

  it("기존 토큰 CSS 가 있으면 멈추고, --css 로 함께 쓰면 기존 값이 이겨요", async () => {
    const root = project(APP);
    const before = tree(root);
    const stop = await runImport(root, { id: "pebble", fetchImpl: NET });
    expect(stop.code).toBe(1);
    expect(stop.lines.join("\n")).toContain("--css");
    expect(tree(root)).toEqual(before);

    writeFileSync(join(root, "src/index.css"), ":root{--color-primary:#ff0000;--color-canvas:#ffffff;--brand:#ff0000}");
    const r = await runImport(root, { id: "pebble", fetchImpl: NET, css: "src/pebble.css" });
    expect(r.code).toBe(0);
    expect(read(root, "src/pebble.css")).not.toMatch(/--color-primary:/);
    expect(read(root, "src/pebble.css")).toContain("--color-primary-hover:");
    expect(r.lines.join("\n")).toContain("기존 값 유지");
    const cfg = JSON.parse(read(root, "ds-lint.config.json"));
    expect(cfg.tokensCss).toEqual(["src/pebble.css", "src/index.css"]);
    expect(read(root, "src/index.css")).toContain("--color-primary:#ff0000");
  });

  it("우리가 만들지 않은 CSS 가 그 자리에 있으면 덮어쓰지 않아요", async () => {
    const root = project({ ...bare_files(), [CSS]: ":root{--mine:1}\n" });
    const r = await runImport(root, { id: "pebble", fetchImpl: NET });
    expect(r.code).toBe(1);
    expect(read(root, CSS)).toBe(":root{--mine:1}\n");
  });

  it("깨진 설정 파일과 프로젝트 밖 --css 는 멈춰요", async () => {
    const bad = project({ ...bare_files(), "ds-lint.config.json": "{oops" });
    expect((await runImport(bad, { id: "pebble", fetchImpl: NET })).code).toBe(1);
    expect(read(bad, "ds-lint.config.json")).toBe("{oops");
    for (const css of ["../out.css", "/tmp/out.css", "src/x.txt"]) {
      expect((await runImport(bare(), { id: "pebble", fetchImpl: NET, css })).code).toBe(1);
    }
  });

  it("브랜드 원래 값의 대비 부족은 오류로 두고 안내해요", async () => {
    const root = bare();
    const r = await runImport(root, { id: "pebble", fetchImpl: NET });
    const text = r.lines.join("\n");
    expect(text).toContain("브랜드 원래 값");
    expect(text).toContain("ds-allow contrast/aa");
    expect(JSON.parse(read(root, "ds-lint.config.json")).rules?.["contrast/aa"]).toBeUndefined();
    expect(collectFiles(["src"], root, loadConfig(root)).length).toBeGreaterThan(0);
  });
});

function bare_files(): Record<string, string> {
  return { "package.json": '{"name":"x"}', "src/App.tsx": SRC };
}

describe("import 요청 이름표", () => {
  it("모든 요청에 fettle/버전 User-Agent 를 붙이고 다른 정보는 넣지 않아요", async () => {
    const seen: string[] = [];
    const inner = fakeFetch({ pebble: PEBBLE });
    const spy = (async (input: string | URL | Request, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get("user-agent") ?? "");
      return inner(input, init);
    }) as typeof fetch;
    await runImport(bare(), { id: "pebble", dryRun: true, fetchImpl: spy });
    expect(seen.length).toBe(2);
    for (const ua of seen) expect(ua).toBe(USER_AGENT);
    expect(USER_AGENT).toMatch(/^fettle\/\d+\.\d+\.\d+ \(\+https:\/\/github\.com\/brainchildStudio\/fettle\)$/);
  });
});
