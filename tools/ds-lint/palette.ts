// 토큰 엔진에서 검사 기준을 가져온다. 대비 계산과 보정은 엔진 것을 그대로 쓴다.
import { contrast, hexToOklch, type Oklch } from "../../src/tokens/color.ts";
import { DEFAULT_PRESET, NUMBER_STEPS, SPACE_SCALE, TYPE_STEPS, buildTokens, nudgeForContrast, presetDials, type Tokens } from "../../src/tokens/engine.ts";

export { contrast, nudgeForContrast, hexToOklch };
export type Theme = "light" | "dark";

export const TOKENS: Record<Theme, Tokens> = {
  light: buildTokens(presetDials(DEFAULT_PRESET, "light")),
  dark: buildTokens(presetDials(DEFAULT_PRESET, "dark")),
};

export const TYPE_PX = TYPE_STEPS.map((s) => s.px) as number[];
export const NUMBER_PX = NUMBER_STEPS.map((s) => s.px) as number[];
export const SCALE_PX = [...TYPE_PX, ...NUMBER_PX].sort((a, b) => a - b);
export const MIN_TEXT_PX = 9;
export const TOUCH_MIN_PX = 44;
export const SPACE_STEPS = [...SPACE_SCALE] as number[];

/** 글자 크기 px -> 쓸 토큰. 큰 숫자 단계는 다이얼에 따라 달라지므로 토큰을 쓰지 않는다. */
export const TYPE_TOKEN: Record<number, string> = Object.fromEntries(TYPE_STEPS.map((s) => [s.px, `var(--text-${s.name})`]));

/**
 * 검사 기준 묶음. 기본값은 Fettle 자기 토큰이고, 앱 설정(ds-lint.config.json)이 있으면 그 앱의 토큰 CSS 에서 만든다.
 * lintSource 가 시작할 때 useProfile 로 바꿔 끼운다. 아래 함수들은 모두 이 묶음을 읽는다.
 */
export interface Profile {
  vars: Partial<Record<Theme, Record<string, string>>>;
  themes: Theme[];
  /** 역할별 색 토큰 후보. 앱은 이름 규칙으로 나눈다 */
  roleVars: Record<Exclude<Role, "any">, string[]>;
  scalePx: number[];
  typeToken: Record<number, string>;
  minTextPx: number;
  touchMinPx: number;
  /** 간격 단위(px). 기본 4 */
  spaceStep: number;
  /** 단위에 안 맞아도 통과하는 값(헤어라인 1px 등) */
  spaceAllow: number[];
  /** 알파 색을 \`rgb(var(--토큰-rgb) / 알파)\` 로 옮길 때 붙는 이름 꼬리. 없으면 알파 색은 자동 수정하지 않아요 */
  channelSuffix?: string;
  /** 앱 토큰을 쓰는지 */
  custom: boolean;
  /** 자동 수정은 못 해도 가까운 토큰으로 제안은 하는 색 거리의 끝. 이 위는 알리기만 해요 */
  suggestDistance: number;
  /** 쓰임(글자, 바탕, 선)을 설정이 아니라 토큰 이름으로 짐작했는지. 짐작이면 쓰임에 맞는 토큰을 먼저 보고, 안 맞으면 넓혀요 */
  rolesInferred: boolean;
  /** 쓰임별로 볼 토큰 묶음 순서(맞는 이름, 이름 없는 것, 다른 쓰임의 이름). rolesInferred 일 때만 있어요 */
  tiers?: Partial<Record<Role, string[][]>>;
  /** Tailwind 를 쓰는 프로젝트인지. 안내에 min-h-11 같은 클래스를 말해도 되는지 정해요 */
  tailwind: boolean;
  /** 토큰 이름이 실제 CSS 변수가 아니에요(DESIGN.md 머리말에서만 읽음). 자동 수정은 하지 않고 이름만 알려요 */
  virtual?: boolean;
  /** virtual 일 때 어디서 읽었는지(안내 글에 써요). 예: "DESIGN.md 머리말의 colors" */
  virtualSource?: string;
  /** virtual 일 때 그 파일 이름 */
  virtualFile?: string;
}

const SERIES_IDS = [1, 2, 3, 4, 5, 6];
const DEFAULT_ROLE_VARS: Profile["roleVars"] = {
  text: ["--text-default", "--text-muted", "--text-subtle", "--text-inverse", "--accent-text", "--accent-on", "--trend-up-text", "--trend-down-text", "--status-positive", "--status-negative", "--status-warning", ...SERIES_IDS.map((i) => `--series-${i}-text`)],
  bg: ["--surface-canvas", "--surface-raised", "--surface-sunken", "--surface-inverse", "--accent-default", "--accent-soft"],
  line: ["--line-default", "--line-strong", "--accent-default", "--surface-inverse"],
};

export const DEFAULT_PROFILE: Profile = {
  vars: { light: TOKENS.light.vars, dark: TOKENS.dark.vars },
  themes: ["light", "dark"],
  roleVars: DEFAULT_ROLE_VARS,
  scalePx: SCALE_PX,
  typeToken: TYPE_TOKEN,
  minTextPx: MIN_TEXT_PX,
  touchMinPx: TOUCH_MIN_PX,
  spaceStep: 4,
  spaceAllow: [],
  custom: false,
  suggestDistance: 0.1,
  rolesInferred: false,
  tiers: undefined,
  tailwind: true,
};

export const P: Profile = { ...DEFAULT_PROFILE };
export function useProfile(p: Profile) {
  Object.assign(P, { virtual: false, virtualSource: undefined, virtualFile: undefined }, p);
}

/** 가장 가까운 단계. 같은 거리면 큰 쪽 */
export function nearestStep(px: number, steps: number[]): number {
  let best = steps[0];
  for (const s of steps) {
    const d = Math.abs(s - px);
    const bd = Math.abs(best - px);
    if (d < bd || (d === bd && s > best)) best = s;
  }
  return best;
}

/** 간격 단위(기본 4px)에서 가장 가까운 값. 같은 거리면 큰 쪽 */
export const round4 = (px: number) => {
  const u = P.spaceStep;
  const lo = Math.floor(px / u) * u;
  const hi = lo + u;
  return px - lo < hi - px ? lo : hi;
};

// ---------- 색 ----------

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
export const isHex = (v: string) => HEX.test(v.trim());

/** #abc, #aabbcc, #aabbccdd -> #aabbcc (알파는 버린다) */
export function normHex(v: string): string | null {
  const m = v.trim().match(HEX);
  if (!m) return null;
  let h = m[1].toLowerCase();
  if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
  return `#${h.slice(0, 6)}`;
}

/** var(--x) 를 따라가 hex 로. 못 풀면 null */
export function resolveVar(name: string, theme: Theme): string | null {
  const vars = P.vars[theme] ?? {};
  let cur = vars[name];
  for (let i = 0; i < 8 && cur !== undefined; i++) {
    const m = cur.match(/^var\((--[a-z0-9-]+)\)$/);
    if (!m) break;
    cur = vars[m[1]];
  }
  return cur !== undefined && isHex(cur) ? normHex(cur) : null;
}

/** 색 표현 하나를 해당 테마의 hex 로. hex 리터럴, var(--토큰), 토큰 이름이 대상 */
export function colorToHex(expr: string, theme: Theme): string | null {
  const t = expr.trim();
  if (/^#([0-9a-f]{4}|[0-9a-f]{8})$/i.test(t)) return null; // 알파가 있으면 뒤에 깔린 색을 몰라 대비를 잴 수 없어요
  const hex = normHex(t);
  if (hex) return hex;
  const v = t.match(/^var\((--[a-z0-9-]+)(?:\s*,.*)?\)$/);
  if (v) return resolveVar(v[1], theme);
  return null;
}

/** Tailwind 색 이름 -> 토큰 변수. 이름(heading 등)을 토큰으로 되짚은 표 */
export const TW_COLOR_VAR: Record<string, string> = {
  heading: "--text-default",
  secondary: "--text-muted",
  tertiary: "--text-subtle",
  canvas: "--surface-canvas",
  raised: "--surface-raised",
  sunken: "--surface-sunken",
  "widget-surface": "--surface-raised",
  "widget-page": "--surface-canvas",
  line: "--line-default",
  "line-strong": "--line-strong",
  accent: "--accent-default",
  "accent-on": "--accent-on",
  "accent-text": "--accent-text",
  "accent-soft": "--accent-soft",
  "trend-up": "--trend-up",
  "trend-down": "--trend-down",
  "trend-up-text": "--trend-up-text",
  "trend-down-text": "--trend-down-text",
  "trend-up-soft": "--trend-up-soft",
  "trend-down-soft": "--trend-down-soft",
  "status-positive": "--status-positive",
  "status-negative": "--status-negative",
  "status-warning": "--status-warning",
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap((i) => [[`series-${i}`, `--series-${i}`], [`series-${i}-text`, `--series-${i}-text`]])),
};

export type Role = "text" | "bg" | "line" | "any";
const roleVars = (role: Role): string[] => (role === "any" ? [...new Set([...P.roleVars.text, ...P.roleVars.bg, ...P.roleVars.line])] : P.roleVars[role]);

const lab = (hex: string) => {
  const o: Oklch = hexToOklch(hex);
  const rad = (o.h * Math.PI) / 180;
  return [o.l, o.c * Math.cos(rad), o.c * Math.sin(rad)] as const;
};
export function colorDistance(a: string, b: string): number {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

// 채도가 이만큼 넘는 색은 색상(hue)도 견줘요. 회색에 가까운 색은 색상이 불안정해서 거리만 봐요
const SATURATED = 0.03;
const TINTED = 0.015;
const HUE_GAP_MAX = 15;

/** 두 색이 같은 계열인지. 채도 있는 색은 색상 차이가 15도 이내여야 해요(자동 수정 판단용) */
export function sameFamily(a: string, b: string): boolean {
  const x = hexToOklch(a);
  const y = hexToOklch(b);
  if (Math.max(x.c, y.c) < SATURATED) return true;
  if (Math.min(x.c, y.c) < TINTED) return false;
  const gap = Math.abs(x.h - y.h) % 360;
  return Math.min(gap, 360 - gap) <= HUE_GAP_MAX;
}

/** 쓰임에 맞는 토큰 중 가장 가까운 것 (밝은 테마 값 기준).
 * 쓰임을 이름으로 짐작한 경우(P.tiers)는 맞는 이름 먼저, 이름 없는 것, 다른 쓰임 순으로 봐요. 앞 묶음에서 autoMax 안, 같은 색 계열인 것이 나오면 거기서 끝내고, 없으면 전체에서 가장 가까운 것이에요 */
export function nearestToken(hex: string, role: Role, accept?: (name: string) => boolean, autoMax?: number): { name: string; value: string; distance: number } | null {
  const norm = normHex(hex);
  if (!norm) return null;
  let overall: { name: string; value: string; distance: number } | null = null;
  for (const names of P.tiers?.[role] ?? [roleVars(role)]) {
    let best: { name: string; value: string; distance: number } | null = null;
    for (const name of names) {
      if (accept && !accept(name)) continue;
      const value = resolveVar(name, P.themes[0]);
      if (!value) continue;
      const distance = colorDistance(norm, value);
      if (!best || distance < best.distance) best = { name, value, distance };
    }
    if (!best) continue;
    if (autoMax !== undefined && best.distance <= autoMax && sameFamily(norm, best.value)) return best;
    if (!overall || best.distance < overall.distance) overall = best;
  }
  return overall;
}

/** 두 색의 대비를 밝은·어두운 테마 양쪽에서 잰다. 최악의 값을 돌려준다. */
export function worstContrast(fg: string, bg: string, themes: Theme[] = P.themes): { ratio: number; theme: Theme; fg: string; bg: string } | null {
  let worst: { ratio: number; theme: Theme; fg: string; bg: string } | null = null;
  for (const th of themes) {
    const f = colorToHex(fg, th);
    const b = colorToHex(bg, th);
    if (!f || !b) continue;
    const ratio = contrast(f, b);
    if (!worst || ratio < worst.ratio) worst = { ratio, theme: th, fg: f, bg: b };
  }
  return worst;
}

/** 글자색을 바탕에서 4.5:1 이 되도록 밝기만 밀어 찾은 값 (엔진의 nudgeForContrast) */
export function suggestOnBg(fgHex: string, bgHex: string): string {
  const o = hexToOklch(fgHex);
  const bgL = hexToOklch(bgHex).l;
  return nudgeForContrast(o.h, o.l, o.c, o.l > bgL ? 1 : -1, [bgHex]);
}

/** 토큰 풀 이름: --text-muted -> var(--text-muted) */
export const v = (name: string) => `var(${name})`;
