// 프로젝트 토큰을 읽는 순수 함수 모음(Node 없이 돎). CSS 의 :root 변수, Tailwind v4 @theme, DESIGN.md 머리말을 같은 모양으로 만든다.
// 파일을 찾고 읽는 일은 discover.ts(Node)가 하고, 여기는 글자만 받아요.
import postcss from "postcss";
import type { AtRule, Rule as CssRule } from "postcss";
import { oklchToHex } from "../../src/tokens/color.ts";

export interface TokenSet {
  /** 기본(밝은) 값. :root 와 @theme */
  light: Record<string, string>;
  /** 어두운 테마가 덮어쓰는 값만. [data-theme="dark"], .dark, prefers-color-scheme: dark */
  dark: Record<string, string>;
  /** :root 의 color-scheme 이 dark 하나뿐이면 dark. 한 테마짜리 앱이 어느 쪽인지 */
  scheme?: "light" | "dark";
  /** @theme 블록에서 읽은 변수 수 */
  themeVars: number;
}

const DARK_SELECTOR = /^(?::root|html|body)?(?:\.dark|\.theme-dark|\.dark-mode|\[data-(?:theme|mode|color-scheme)=["']?dark["']?\])$/;

/** 토큰을 정의하는 자리의 선택자인지: :root 나 어두운 테마 선택자 */
export const isTokenSelector = (selector: string) => selector.split(",").some((s) => s.trim() === ":root" || DARK_SELECTOR.test(s.trim()));
/** Tailwind v4 의 @theme (inline, static 도 같아요) */
export const isThemeAtRule = (n: { type: string; name?: string } | undefined) => n?.type === "atrule" && n.name === "theme";

/** CSS 글 하나에서 토큰을 모은다. 뒤에 나온 값이 앞을 덮어요 */
export function readCssTokens(css: string, into?: TokenSet, from?: string): TokenSet {
  const out: TokenSet = into ?? { light: {}, dark: {}, themeVars: 0 };
  let root: postcss.Root;
  try {
    root = postcss.parse(css, { from });
  } catch {
    return out;
  }
  const put = (target: Record<string, string>, r: { walkDecls: CssRule["walkDecls"] }) =>
    r.walkDecls((d) => {
      if (!d.prop.startsWith("--")) return;
      const val = d.value.trim();
      if (val === "initial" || val === "unset") return; // Tailwind 의 `--color-*: initial` 은 값이 아니라 초기화
      target[d.prop] = val;
    });
  root.walkRules((r) => {
    const parts = r.selector.split(",").map((s) => s.trim());
    const inDarkMedia = r.parent?.type === "atrule" && (r.parent as AtRule).name === "media" && /prefers-color-scheme:\s*dark/.test((r.parent as AtRule).params);
    if (parts.includes(":root")) {
      put(inDarkMedia ? out.dark : out.light, r);
      if (!inDarkMedia)
        r.walkDecls("color-scheme", (d) => {
          const v = d.value.trim();
          if (/\bdark\b/.test(v) && !/\blight\b/.test(v)) out.scheme = "dark";
        });
    } else if (parts.some((s) => DARK_SELECTOR.test(s))) put(out.dark, r);
  });
  root.walkAtRules("theme", (a) => {
    const before = Object.keys(out.light).length;
    put(out.light, a);
    out.themeVars += Math.max(0, Object.keys(out.light).length - before);
  });
  return out;
}

// ---------- 색 값을 hex 로 ----------

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
const rgbHex = (r: number, g: number, b: number) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
const num = (s: string) => (s.endsWith("%") ? parseFloat(s) / 100 : parseFloat(s));

/** 알파가 없는 색 표현(hex, rgb, hsl, oklch)을 #rrggbb 로. 못 바꾸면 null */
export function colorToHex(value: string): string | null {
  const t = value.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(t)) return t.toLowerCase();
  const m = t.match(/^(rgba?|hsla?|oklch)\(\s*([^)]*?)\s*\)$/i);
  if (!m) return null;
  const [body, alpha] = m[2].split("/").map((s) => s.trim());
  if (alpha !== undefined && num(alpha) < 1) return null;
  const p = body.split(/[\s,]+/).filter(Boolean);
  const fn = m[1].toLowerCase();
  if (fn.startsWith("rgb")) {
    if (p.length === 4 && num(p[3]) < 1) return null;
    if (p.length < 3 || p.slice(0, 3).some((x) => x.endsWith("%") || Number.isNaN(Number(x)))) return null;
    return rgbHex(+p[0], +p[1], +p[2]);
  }
  if (fn.startsWith("hsl")) {
    if (p.length === 4 && num(p[3]) < 1) return null;
    if (p.length < 3) return null;
    const h = (((parseFloat(p[0]) % 360) + 360) % 360) / 360;
    const s = num(p[1]);
    const l = num(p[2]);
    if ([h, s, l].some(Number.isNaN)) return null;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const k = 2 * l - q;
    const f = (t0: number) => {
      const x = (t0 + 1) % 1;
      return x < 1 / 6 ? k + (q - k) * 6 * x : x < 0.5 ? q : x < 2 / 3 ? k + (q - k) * (2 / 3 - x) * 6 : k;
    };
    return rgbHex(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255);
  }
  if (p.length < 3) return null;
  const l = num(p[0]);
  const c = p[1].endsWith("%") ? (parseFloat(p[1]) / 100) * 0.4 : parseFloat(p[1]);
  const h = parseFloat(p[2]);
  if ([l, c, h].some(Number.isNaN)) return null;
  return oklchToHex({ l, c, h });
}

/** 색으로 읽히는 값은 hex 로 바꿔 둔다. 그래야 var() 를 따라가 대비와 가장 가까운 토큰을 잴 수 있어요 */
export function normalizeColors(vars: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars)) out[k] = colorToHex(v) ?? v;
  return out;
}

// ---------- 글자 크기와 간격 단계 ----------

const LENGTH = /^(-?\d*\.?\d+)(px|rem)$/;
export const lengthPx = (v: string): number | null => {
  const m = v.trim().match(LENGTH);
  return m ? Math.round(parseFloat(m[1]) * (m[2] === "rem" ? 16 : 1) * 100) / 100 : null;
};

const TYPE_NAME = /^--(?:text|font-size|fontsize|fs|type|type-size)-[\w-]+$/;
const TYPE_NOT = /(line|height|weight|spacing|tracking|leading|color|family|style|transform|decoration|align|shadow)/;
const SPACE_NAME = /^--(?:space|spacing|gap|sp)(?:-[\w-]+)?$/;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export interface DerivedScales {
  typeScale?: number[];
  typeTokens?: Record<string, string>;
  spaceStep?: number;
  spaceAllow?: number[];
}

/** 변수에서 글자 크기 단계와 간격 단위를 뽑는다. 프로젝트가 정의하지 않은 것은 빈 채로 둬요 */
export function deriveScales(vars: Record<string, string>): DerivedScales {
  const out: DerivedScales = {};
  const sizes = new Map<number, string>();
  const space: number[] = [];
  for (const [name, raw] of Object.entries(vars)) {
    const px = lengthPx(raw);
    if (px === null) continue;
    if (TYPE_NAME.test(name) && !TYPE_NOT.test(name.slice(2))) {
      if (px > 0 && !sizes.has(px)) sizes.set(px, name);
    } else if (SPACE_NAME.test(name) && px > 0) space.push(px);
  }
  if (sizes.size >= 3) {
    out.typeScale = [...sizes.keys()].sort((a, b) => a - b);
    out.typeTokens = Object.fromEntries([...sizes].map(([px, name]) => [String(px), name]));
  }
  const whole = [...new Set(space.filter((p) => Number.isInteger(p)))];
  if (whole.length >= 2 || (whole.length === 1 && vars["--spacing"] !== undefined)) {
    const step = whole.reduce(gcd, 0);
    if (step >= 1 && step <= 8) {
      out.spaceStep = step;
      const off = [...new Set(space)].filter((p) => p % step !== 0);
      if (off.length) out.spaceAllow = off;
    }
  }
  return out;
}

// ---------- DESIGN.md 머리말 ----------

type Yaml = { [key: string]: Yaml | string };

/** 중첩 맵과 문자열 값만 읽는 아주 작은 YAML. 목록은 건너뛰어요 */
export function parseFrontMatter(md: string): Yaml | null {
  const m = md.match(/^﻿?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!m) return null;
  const root: Yaml = {};
  const stack: { indent: number; obj: Yaml }[] = [{ indent: -1, obj: root }];
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#") || line.trim().startsWith("- ")) continue;
    const indent = line.length - line.trimStart().length;
    const kv = line.trim().match(/^("[^"]*"|'[^']*'|[^:]+?)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1].replace(/^["']|["']$/g, "");
    let val = kv[2].replace(/\s+#.*$/, "").trim();
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1].obj;
    if (val === "") {
      const child: Yaml = {};
      parent[key] = child;
      stack.push({ indent, obj: child });
    } else {
      val = val.replace(/^["']|["']$/g, "");
      parent[key] = val;
    }
  }
  return root;
}

function flatten(node: Yaml | string | undefined, path: string[] = [], out: [string, string][] = []): [string, string][] {
  if (node === undefined) return out;
  if (typeof node === "string") out.push([path.join("."), node]);
  else for (const [k, v] of Object.entries(node)) flatten(v, [...path, k], out);
  return out;
}

export interface DesignMdTokens {
  /** 색 토큰. 이름은 Tailwind 내보내기와 같은 `--color-<경로>` 로 맞춰요 (CSS 변수로 실제 있는 건 아니에요) */
  vars: Record<string, string>;
  scales: DerivedScales;
}

/** DESIGN.md 머리말(google-labs-code/design.md)의 colors, typography.fontSize, spacing 을 읽는다. 머리말이 없거나 색이 둘 미만이면 null */
export function designMdTokens(md: string): DesignMdTokens | null {
  const fm = parseFrontMatter(md);
  if (!fm) return null;
  const colors = new Map(flatten(fm.colors as Yaml | undefined));
  const resolve = (v: string, depth = 0): string => {
    const ref = v.match(/^\{colors\.([\w.-]+)\}$/);
    return ref && depth < 6 && colors.has(ref[1]) ? resolve(colors.get(ref[1])!, depth + 1) : v;
  };
  const vars: Record<string, string> = {};
  for (const [path, raw] of colors) {
    const hex = colorToHex(resolve(raw));
    if (hex) vars[`--color-${path.replace(/\./g, "-")}`] = hex;
  }
  if (Object.keys(vars).length < 2) return null;
  const sizes = flatten(fm.typography as Yaml | undefined)
    .filter(([p]) => p.endsWith(".fontSize"))
    .map(([, v]) => lengthPx(v))
    .filter((n): n is number => n !== null && n > 0);
  const gaps = flatten(fm.spacing as Yaml | undefined).map(([p, v]) => [p, lengthPx(v) ?? (/^\d*\.?\d+$/.test(v) ? parseFloat(v) : null)] as const);
  const scales: DerivedScales = {};
  const uniq = [...new Set(sizes)].sort((a, b) => a - b);
  if (uniq.length >= 3) scales.typeScale = uniq;
  const spaceVars = Object.fromEntries(gaps.filter(([, n]) => n !== null).map(([p, n]) => [`--space-${p.replace(/\./g, "-")}`, `${n}px`]));
  Object.assign(scales, { ...deriveScales(spaceVars), typeScale: scales.typeScale });
  if (!scales.typeScale) delete scales.typeScale;
  return { vars, scales };
}

/** 색으로 읽히는 변수 수 */
export const colorCount = (vars: Record<string, string>) => Object.values(vars).filter((v) => colorToHex(v) !== null).length;

/** 기준 한 줄 설명: 파일, 종류, 색 개수, 어두운 테마 */
export function describeTokens(files: string[], set: TokenSet, kind: "css" | "tailwind" | "config", n: number): string {
  const what = kind === "tailwind" ? "Tailwind @theme" : ":root 변수";
  const dark = Object.keys(set.dark).length ? ", 어두운 테마 있음" : "";
  return `기준: ${files.join(", ")} (${what}, 색 ${n}개${dark})`;
}

/** `--ink-rgb: 16 19 26` 처럼 색 변수(--ink)와 같은 색을 채널 세 개로 적어 둔 변수를 찾아 이름 꼬리(-rgb)를 돌려줘요. 없으면 undefined */
export function detectChannelSuffix(vars: Record<string, string>): string | undefined {
  const counts = new Map<string, number>();
  for (const [name, raw] of Object.entries(vars)) {
    const m = raw.trim().match(/^(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})$/);
    if (!m) continue;
    const want = `#${[m[1], m[2], m[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
    for (const [base, value] of Object.entries(vars)) {
      if (base === name || !name.startsWith(base)) continue;
      const suffix = name.slice(base.length);
      if (!/^[-_][a-z]+$/i.test(suffix)) continue;
      if (colorToHex(value)?.toLowerCase() === want) counts.set(suffix, (counts.get(suffix) ?? 0) + 1);
    }
  }
  let best: string | undefined;
  for (const [suffix, n] of counts) if (!best || n > counts.get(best)!) best = suffix;
  return best;
}
