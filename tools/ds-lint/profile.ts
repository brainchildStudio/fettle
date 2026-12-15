// 앱 설정(ds-lint.config.json)에서 검사 기준(Profile)을 만든다. 하네스 자기 토큰 대신 그 앱의 토큰 CSS 를 기준으로 삼는다.
import { host } from "./host.ts";
import { DEFAULT_PROFILE, isHex, type Profile } from "./palette.ts";
import { normalizeColors } from "./tokens-read.ts";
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

export function profileFor(cfg: LintConfig): Profile {
  const hit = cache.get(cfg);
  if (hit) return hit;
  // 프로젝트 토큰을 못 찾았으면 빈 기준이에요. 하네스 자기 토큰으로 되돌아가지 않아요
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
  };
  if (!vars) return base;

  const theme = cfg.tokenTheme ?? "light";
  // 어두운 테마가 따로 있으면 두 테마를 다 재요. 어두운 값은 밝은 값 위에 덮어써요
  const both = dark && theme === "light";
  const names = opaqueColorNames(vars, cfg.channelSuffix);
  const pick = (re?: string) => (re ? names.filter((n) => new RegExp(re).test(n)) : names);
  const nonEmpty = (xs: string[]) => (xs.length ? xs : names);
  return {
    ...base,
    vars: both ? { light: vars, dark: { ...vars, ...dark } } : { [theme]: vars },
    themes: both ? ["light", "dark"] : [theme],
    virtual: cfg.baseline?.kind === "design-md" || cfg.baseline?.kind === "tailwind-config",
    ...(cfg.baseline?.kind === "design-md" ? { virtualSource: "DESIGN.md 머리말의 colors", virtualFile: cfg.baseline.files[0] ?? "DESIGN.md" } : {}),
    ...(cfg.baseline?.kind === "tailwind-config" ? { virtualSource: `${cfg.baseline.files[0] ?? "tailwind.config"} 의 colors`, virtualFile: cfg.baseline.files[0] ?? "tailwind.config" } : {}),
    roleVars: { text: nonEmpty(pick(cfg.colorRoles?.text)), bg: nonEmpty(pick(cfg.colorRoles?.bg)), line: nonEmpty(pick(cfg.colorRoles?.line)) },
    custom: true,
  };
}
