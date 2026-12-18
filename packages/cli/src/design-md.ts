// oh-my-design(OmD) DESIGN.md v3 를 읽어 토큰 CSS 와 설정 값으로 바꾼다. 글자만 받는 순수 함수라 네트워크도 파일도 몰라요.
// 규칙: 값은 파일에 적힌 것만 옮기고, 비어 있다고 적힌 칸(omitted)은 추측해 채우지 않아요. 글꼴은 이름만 적고 파일은 다루지 않아요.
import { contrast } from "../../../src/tokens/color.ts";
import { colorToHex, deriveScales, lengthPx, parseFrontMatter } from "../../../tools/ds-lint/tokens-read.ts";

type Yaml = { [key: string]: Yaml | string };

const EM = String.fromCharCode(0x2014);
/** 파일에서 가져온 글을 안내문이나 CSS 주석에 넣기 전에 다듬는다 (em-dash, 주석 끝 표시, 줄바꿈) */
export const plain = (s: string): string => s.split(EM).join("-").replace(/\*\//g, "* /").replace(/[\r\n\t]+/g, " ").trim();
/** CSS 에 들어가는 이름(글꼴, 문서 이름)은 글자, 숫자, 몇 가지 기호만 남겨요 */
const safeName = (s: string): string => s.replace(/[^\p{L}\p{N} ._+&'-]/gu, " ").replace(/\s+/g, " ").trim();

export interface OmdFont {
  /** 만들 변수 이름 (--font-<role>) 과 값 */
  role: string;
  stack: string;
  /** 브랜드 글꼴 이름. 이름 없이 System 만 쓰면 undefined */
  brand?: string;
  /** public 이 아니면 재배포 권리를 확인하지 못한 글꼴 */
  redistributable: boolean;
  /** 대체 글꼴이 없을 때 safeDefaults 에 적힌 추천 */
  suggest?: string[];
  substitutes: string[];
}

export interface OmdContrastGap {
  fg: string;
  bg: string;
  ratio: number;
}

export interface OmdTokens {
  name: string;
  /** 생성 CSS 의 `:root` 안에 들어갈 선언 줄 */
  css: string[];
  colors: number;
  /** 알파 등으로 못 옮긴 색 */
  skippedColors: number;
  sizes: number[];
  typeScale?: number[];
  spaceStep?: number;
  spaceAllow?: number[];
  /** 간격 값들의 최대공약수(1~8). 1 이면 검사하지 않아요. 값이 모자라거나 8 을 넘으면 없음 */
  spaceGcd?: number;
  spacing: number;
  radii: number;
  fonts: OmdFont[];
  omitted: { section: string; reason: string }[];
  gaps: OmdContrastGap[];
  /** 이름 정규화로 겹쳐서 -2 를 붙인 변수 */
  renamed: string[];
  /** 안내로 알릴 말 (색 아닌 것) */
  notes: string[];
}

export type OmdParse = { ok: true; tokens: OmdTokens } | { ok: false; reason: "no-front-matter" | "few-colors" | "no-name" };

const kebab = (s: string): string =>
  s
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** 이름 정규화가 겹치면 뒤 것에 -2, -3 을 붙인다 */
function uniqueName(prefix: string, raw: string, taken: Set<string>, renamed: string[]): string {
  const base = `${prefix}-${kebab(raw) || "x"}`;
  let name = base;
  for (let i = 2; taken.has(name); i++) name = `${base}-${i}`;
  if (name !== base) renamed.push(name);
  taken.add(name);
  return name;
}

const flatten = (node: Yaml | string | undefined, path: string[] = [], out: [string, string][] = []): [string, string][] => {
  if (node === undefined) return out;
  if (typeof node === "string") out.push([path.join("."), node]);
  else for (const [k, v] of Object.entries(node)) flatten(v, [...path, k], out);
  return out;
};

const asMap = (v: Yaml | string | undefined): Yaml => (v && typeof v !== "string" ? v : {});

/** 머리말에서 목록(`- 값`)과 목록 항목(`- section: x` 다음 줄 `reason: y`)을 모은다. parseFrontMatter 는 목록을 건너뛰어서 따로 읽어요 */
export function frontMatterLists(md: string): Map<string, (string | Record<string, string>)[]> {
  const out = new Map<string, (string | Record<string, string>)[]>();
  const m = md.match(/^﻿?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!m) return out;
  const unq = (s: string) => s.trim().replace(/^["']|["']$/g, "");
  const keys: { indent: number; key: string }[] = [];
  let item: { indent: number; rec: Record<string, string> } | null = null;
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    const t = line.trim();
    if (item && indent > item.indent && !t.startsWith("- ")) {
      const kv = t.match(/^([\w-]+)\s*:\s*(.*)$/);
      if (kv) item.rec[kv[1]] = unq(kv[2]);
      continue;
    }
    if (t.startsWith("- ")) {
      while (keys.length && keys[keys.length - 1].indent >= indent) keys.pop();
      const path = keys.map((k) => k.key).join(".");
      const body = t.slice(2);
      const kv = body.match(/^([\w-]+)\s*:\s*(.*)$/);
      const list = out.get(path) ?? out.set(path, []).get(path)!;
      if (kv) {
        const rec: Record<string, string> = { [kv[1]]: unq(kv[2]) };
        list.push(rec);
        item = { indent, rec };
      } else {
        list.push(unq(body));
        item = null;
      }
      continue;
    }
    item = null;
    const kv = t.match(/^("[^"]*"|'[^']*'|[^:]+?)\s*:\s*(.*)$/);
    if (!kv) continue;
    while (keys.length && keys[keys.length - 1].indent >= indent) keys.pop();
    keys.push({ indent, key: unq(kv[1]) });
  }
  return out;
}

const GENERIC = new Set(["serif", "sans-serif", "monospace", "system-ui", "ui-monospace", "ui-sans-serif", "ui-serif", "cursive", "fantasy"]);
const quote = (family: string) => (GENERIC.has(family) ? family : `"${family}"`);
const genericFor = (role: string) => (/mono|code/.test(role) ? "monospace" : /serif/.test(role) && !/sans/.test(role) ? "serif" : "sans-serif");

function buildFonts(fm: Yaml, lists: ReturnType<typeof frontMatterLists>): OmdFont[] {
  const fonts = asMap(fm.fonts);
  const roles = asMap(fonts.roles);
  const faces = asMap(fonts.faces);
  const out: OmdFont[] = [];
  const taken = new Set<string>();
  for (const [role, raw] of Object.entries(roles)) {
    if (typeof raw !== "string") continue;
    const roleName = kebab(role);
    if (!roleName || taken.has(roleName)) continue;
    taken.add(roleName);
    const names = raw.split(",").map(safeName).filter(Boolean);
    const generic = genericFor(roleName);
    const brand = names[0];
    if (!brand) continue;
    if (/^(system|system-ui)$/i.test(brand)) {
      out.push({ role: roleName, stack: generic === "monospace" ? "ui-monospace, monospace" : `system-ui, ${generic}`, redistributable: true, substitutes: [] });
      continue;
    }
    const face = asMap(faces[raw.split(",")[0].trim()] ?? faces[brand]);
    const subs = asMap(face.substitutes);
    const substitutes = [...new Set(Object.values(subs).map((s) => (typeof s === "string" ? "" : typeof s.family === "string" ? safeName(s.family) : "")).filter(Boolean))];
    const safe = [...lists.entries()].filter(([p]) => p.startsWith("fonts.safeDefaults.")).flatMap(([, v]) => v.filter((x): x is string => typeof x === "string").map(safeName));
    const stack = [...new Set([...names, ...substitutes])].map(quote).concat(generic).join(", ");
    out.push({
      role: roleName,
      stack,
      brand,
      redistributable: face.distribution === "public" || GENERIC.has(brand.toLowerCase()),
      substitutes,
      ...(substitutes.length === 0 && safe.length ? { suggest: [...new Set(safe)].filter(Boolean) } : {}),
    });
  }
  return out;
}

/** OmD DESIGN.md 글을 토큰으로 바꾼다. 머리말이 없거나 색이 둘 미만이면 이유를 돌려줘요 */
export function parseOmd(md: string): OmdParse {
  const text = md.replace(/\r\n?/g, "\n");
  const fm = parseFrontMatter(text);
  if (!fm) return { ok: false, reason: "no-front-matter" };
  const lists = frontMatterLists(text);
  const nameRaw = typeof fm.name === "string" ? safeName(fm.name) : "";
  if (!nameRaw) return { ok: false, reason: "no-name" };

  const omitted = (lists.get("omitted") ?? [])
    .filter((x): x is Record<string, string> => typeof x !== "string" && typeof x.section === "string")
    .map((x) => ({ section: plain(x.section).toLowerCase(), reason: plain(x.reason ?? "") }));
  const skip = new Set(omitted.map((o) => o.section));
  const taken = new Set<string>();
  const renamed: string[] = [];
  const notes: string[] = [];
  const css: string[] = [];

  // 색
  const colorEntries = flatten(fm.colors as Yaml | undefined);
  const byPath = new Map(colorEntries);
  const resolve = (v: string, depth = 0): string => {
    const ref = v.match(/^\{colors\.([\w.-]+)\}$/);
    return ref && depth < 6 && byPath.has(ref[1]) ? resolve(byPath.get(ref[1])!, depth + 1) : v;
  };
  const hexOf = (v: string): string | null => {
    const h = colorToHex(resolve(v));
    return h && h.length === 4 ? `#${[...h.slice(1)].map((c) => c + c).join("")}` : h;
  };
  const colorVar = new Map<string, string>(); // 색 경로 -> 변수 이름
  const colorHex = new Map<string, string>(); // 색 경로 -> hex
  let skippedColors = 0;
  const colorLines: string[] = [];
  for (const [path, raw] of colorEntries) {
    const hex = hexOf(raw);
    if (!hex) {
      skippedColors++;
      continue;
    }
    const name = uniqueName("--color", path, taken, renamed);
    colorVar.set(path, name);
    colorHex.set(path, hex);
    const ref = raw.match(/^\{colors\.([\w.-]+)\}$/);
    const target = ref && colorVar.get(ref[1]);
    colorLines.push(`  ${name}: ${target ? `var(${target})` : hex};`);
  }
  if (colorHex.size < 2) return { ok: false, reason: "few-colors" };
  css.push(...colorLines);

  // 글자 크기
  const sizes: number[] = [];
  const typeLines: string[] = [];
  if (skip.has("typography")) notes.push("typography");
  else {
    for (const [role, v] of Object.entries(asMap(fm.typography))) {
      const px = typeof v === "string" ? null : typeof v.fontSize === "string" ? lengthPx(v.fontSize) : null;
      if (px === null || px <= 0) continue;
      typeLines.push(`  ${uniqueName("--text", role, taken, renamed)}: ${px}px;`);
      sizes.push(px);
    }
  }
  css.push(...typeLines);
  const uniqSizes = [...new Set(sizes)].sort((a, b) => a - b);

  // 간격
  const spaceVars: Record<string, string> = {};
  const spaceLines: string[] = [];
  if (!skip.has("spacing")) {
    for (const [key, v] of flatten(fm.spacing as Yaml | undefined)) {
      const px = lengthPx(v) ?? (/^\d*\.?\d+$/.test(v.trim()) ? parseFloat(v) : null);
      if (px === null || px < 0) continue;
      const name = uniqueName("--space", key, taken, renamed);
      spaceLines.push(`  ${name}: ${px}px;`);
      spaceVars[name] = `${px}px`;
    }
  }
  css.push(...spaceLines);
  const derived = deriveScales(spaceVars);
  const step = derived.spaceStep !== undefined && derived.spaceStep >= 2 ? derived.spaceStep : undefined;

  // 반경
  const radiusLines: string[] = [];
  if (!skip.has("rounded")) {
    for (const [key, v] of flatten(fm.rounded as Yaml | undefined)) {
      const t = v.trim();
      const px = lengthPx(t);
      const name = () => uniqueName("--radius", key, taken, renamed);
      if (px !== null && px >= 0) {
        const pill = px >= 999 || /^(full|pill)$/i.test(key);
        radiusLines.push(`  ${name()}: ${px}px;${/rem$/.test(t) ? ` /* ${t} */` : ""}${pill ? " /* 알약 */" : ""}`);
      } else if (/^\d*\.?\d+%$/.test(t)) radiusLines.push(`  ${name()}: ${t};`);
      else if (t === "0") radiusLines.push(`  ${name()}: 0px;`);
    }
  }
  css.push(...radiusLines);

  // 글꼴 (이름만)
  const fonts = buildFonts(fm, lists);
  for (const f of fonts) css.push(`  ${uniqueName("--font", f.role, taken, renamed)}: ${f.stack};`);

  // 브랜드 자신의 대비 미달: on-<이름> 글자색과 <이름> 바탕색 짝
  const gaps: OmdContrastGap[] = [];
  for (const [path, hex] of colorHex) {
    const m = path.match(/^(.*?)on-(.+)$/);
    if (!m) continue;
    const bg = colorHex.get(`${m[1]}${m[2]}`);
    if (!bg) continue;
    const ratio = contrast(hex, bg);
    if (ratio < 4.5) gaps.push({ fg: `${path} ${hex}`, bg: `${m[1]}${m[2]} ${bg}`, ratio: Math.round(ratio * 100) / 100 });
  }

  return {
    ok: true,
    tokens: {
      name: nameRaw,
      css,
      colors: colorHex.size,
      skippedColors,
      sizes: uniqSizes,
      ...(uniqSizes.length >= 3 ? { typeScale: uniqSizes } : {}),
      ...(derived.spaceStep !== undefined ? { spaceGcd: derived.spaceStep } : {}),
      ...(step !== undefined ? { spaceStep: step, ...(derived.spaceAllow ? { spaceAllow: derived.spaceAllow } : {}) } : {}),
      spacing: spaceLines.length,
      radii: radiusLines.length,
      fonts,
      omitted,
      gaps,
      renamed,
      notes,
    },
  };
}

export interface CssSource {
  /** 받은 곳: URL 이나 파일 이름 */
  from: string;
  date: string;
  /** 이 글을 만든 명령 이름 */
  cli: string;
}

export const GENERATED_MARK = "fettle import 로 만든 파일";

/** 토큰 CSS 글. 머리 주석에 출처와 권리 안내를 남기고, 값은 :root 안에만 둔다 */
export function renderCss(t: OmdTokens, src: CssSource, skipNames: ReadonlySet<string> = new Set()): { css: string; skipped: string[] } {
  const skipped: string[] = [];
  const body = t.css.filter((line) => {
    const name = line.trim().split(":")[0];
    if (skipNames.has(name)) {
      skipped.push(name);
      return false;
    }
    return true;
  });
  const header = [
    "/*",
    ` * ${GENERATED_MARK}. 직접 고치지 말고 DESIGN.md 를 고친 뒤 \`${src.cli} import --sync\` 로 다시 만들어요.`,
    ` * 출처: ${plain(src.from)}`,
    ` * 받은 날: ${src.date}`,
    ` * 라이선스: oh-my-design 의 글은 MIT 이고, 디자인과 로고는 ${t.name} 의 것이에요.`,
    " * 회사의 공식 파일이 아니에요. 글꼴 파일은 받지 않았고 이름만 적었어요.",
    " */",
  ];
  return { css: [...header, ":root {", ...body, "}", ""].join("\n"), skipped };
}
