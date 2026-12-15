// 앱 설정(ds-lint.config.json)에서 검사 기준(Profile)을 만든다. Fettle 자기 토큰 대신 그 앱의 토큰 CSS 를 기준으로 삼는다.
import { host } from "./host.ts";
import { DEFAULT_PROFILE, isHex, type Profile, type Role } from "./palette.ts";
import { detectChannelSuffix, normalizeColors } from "./tokens-read.ts";
import type { LintConfig } from "./types.ts";

const cache = new WeakMap<LintConfig, Profile>();

const OPAQUE_HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function opaqueColorNames(vars: Record<string, string>, suffix?: string): string[] {
  const names: string[] = [];
  for (const [name, raw] of Object.entries(vars)) {
    if (suffix && name.endsWith(suffix)) continue;
    let cur: string | undefined = raw;
    for (let i = 0; i < 8 && cur !== undefined; i++) {
      const m: RegExpMatchArray | null = cur.match(/^var\((--[\w-]+)\)$/);
      if (!m) break;
      cur = vars[m[1]];
    }
    if (cur !== undefined && isHex(cur) && OPAQUE_HEX.test(cur.trim())) names.push(name);
  }
  return names;
}

// 설정(colorRoles)이 없으면 토큰 이름의 낱말(-로 나눈 조각)로 쓰임을 짐작해요. 예: --ink-2, --text-muted 는 글자, --card, --accent-bg 는 바탕, --line 은 선
const NAME_ROLES: Record<Exclude<Role, "any">, Set<string>> = {
  text: new Set(["text", "ink", "fg", "foreground"]),
  bg: new Set(["bg", "background", "card", "paper", "surface", "soft", "canvas", "panel"]),
  line: new Set(["line", "border", "divider", "stroke", "outline"]),
};
const rolesOfName = (name: string): Set<Exclude<Role, "any">> => {
  const parts = name.replace(/^--(?:color-)?/, "").split(/[-_]/);
  const out = new Set<Exclude<Role, "any">>();
  for (const r of ["text", "bg", "line"] as const) if (parts.some((p) => NAME_ROLES[r].has(p))) out.add(r);
  return out;
};

export function profileFor(cfg: LintConfig): Profile {
  const hit = cache.get(cfg);
  if (hit) return hit;
  // 프로젝트 토큰을 못 찾았으면 빈 기준이에요. Fettle 자기 토큰으로 되돌아가지 않아요
  const none = cfg.baseline?.kind === "none";
  const vars = cfg.tokenVars ?? (cfg.tokensCss ? host.readRootVars?.(cfg) : none ? {} : undefined);
  const dark = cfg.tokenVarsDark ?? (cfg.tokenVars ? undefined : cfg.tokensCss ? host.readDarkVars?.(cfg) : undefined);
  const p = build(cfg, vars, dark);
  cache.set(cfg, p);
  return p;
}

function build(cfg: LintConfig, rawVars: Record<string, string> | undefined, rawDark?: Record<string, string>): Profile {
  const vars = rawVars && normalizeColors(rawVars);
  const dark = rawDark && Object.keys(rawDark).length ? normalizeColors(rawDark) : undefined;
  const d = DEFAULT_PROFILE;
  const base: Profile = {
    ...d,
    minTextPx: cfg.minTextPx ?? d.minTextPx,
    touchMinPx: cfg.touchMinPx ?? d.touchMinPx,
    spaceStep: cfg.spaceStep ?? d.spaceStep,
    spaceAllow: cfg.spaceAllow ?? d.spaceAllow,
    scalePx: cfg.typeScale ? [...cfg.typeScale].sort((a, b) => a - b) : d.scalePx,
    typeToken: cfg.typeTokens ? Object.fromEntries(Object.entries(cfg.typeTokens).map(([px, name]) => [Number(px), `var(${name})`])) : cfg.typeScale ? {} : d.typeToken,
    channelSuffix: cfg.channelSuffix,
    suggestDistance: Math.max(cfg.suggestColorDistance ?? d.suggestDistance, cfg.maxColorDistance),
    // CSS 변수만 쓰는 프로젝트(css, config, design-md)는 Tailwind 클래스를 안내하지 않아요. 기준을 못 정한 기본 설정은 Fettle 쪽이라 그대로 두고요
    tailwind: !cfg.baseline || cfg.baseline.kind === "builtin" || cfg.baseline.kind === "tailwind" || cfg.baseline.kind === "tailwind-config",
  };
  if (!vars) return base;

  const theme = cfg.tokenTheme ?? "light";
  // 어두운 테마가 따로 있으면 두 테마를 다 재요. 어두운 값은 밝은 값 위에 덮어써요
  const both = dark && theme === "light";
  const channelSuffix = cfg.channelSuffix ?? detectChannelSuffix(vars);
  const names = opaqueColorNames(vars, channelSuffix);
  const pick = (re?: string) => (re ? names.filter((n) => new RegExp(re).test(n)) : names);
  const nonEmpty = (xs: string[]) => (xs.length ? xs : names);
  // 쓰임을 직접 적은 쪽은 그 이름만 보고, 안 적은 쪽은 이름으로 짐작해 맞는 묶음부터 봐요(맞는 이름, 어느 쓰임도 아닌 이름, 다른 쓰임의 이름)
  const roleNames: Record<"text" | "bg" | "line", string[]> = { text: [], bg: [], line: [] };
  const tiers: NonNullable<Profile["tiers"]> = {};
  let inferred = false;
  for (const r of ["text", "bg", "line"] as const) {
    const re = cfg.colorRoles?.[r];
    if (re) {
      roleNames[r] = nonEmpty(pick(re));
      continue;
    }
    inferred = true;
    const own = names.filter((n) => rolesOfName(n).has(r));
    const neutral = names.filter((n) => rolesOfName(n).size === 0);
    const rest = names.filter((n) => rolesOfName(n).size > 0 && !rolesOfName(n).has(r));
    roleNames[r] = own.length ? own : names;
    tiers[r] = [own, neutral, rest].filter((t) => t.length);
  }
  return {
    ...base,
    vars: both ? { light: vars, dark: { ...vars, ...dark } } : { [theme]: vars },
    themes: both ? ["light", "dark"] : [theme],
    virtual: cfg.baseline?.kind === "design-md" || cfg.baseline?.kind === "tailwind-config",
    ...(cfg.baseline?.kind === "design-md" ? { virtualSource: "DESIGN.md 머리말의 colors", virtualFile: cfg.baseline.files[0] ?? "DESIGN.md" } : {}),
    ...(cfg.baseline?.kind === "tailwind-config" ? { virtualSource: `${cfg.baseline.files[0] ?? "tailwind.config"} 의 colors`, virtualFile: cfg.baseline.files[0] ?? "tailwind.config" } : {}),
    roleVars: roleNames,
    channelSuffix,
    rolesInferred: inferred,
    tiers: inferred ? tiers : undefined,
    custom: true,
  };
}
