// Node 없이 도는 검사 핵심. 브라우저(킬른)와 CLI, 훅, MCP 가 같은 코드를 써요. 이 그래프에는 node: 를 가져오는 파일이 없어야 해요.
// 파서는 host.ts 로 꽂아요(Node 는 lint.ts, 브라우저는 browser.ts).
import { presetRules } from "../../rules/presets.ts";
import { RULE_BY_ID } from "../../rules/rules.ts";
import { scanCss } from "./css.ts";
import { host } from "./host.ts";
import { EM_DASH, emDashEdit } from "./detect.ts";
import { scanHtml } from "./html.ts";
import { useProfile } from "./palette.ts";
import { tokenExistsFindings } from "./token-exists.ts";
import { profileFor } from "./profile.ts";
import { isSuppressed } from "./suppress.ts";
import { scanTs, type RawHit } from "./ts.ts";
import { designScore } from "./score.ts";
import { DEFAULT_CONFIG, type Edit, type LintConfig, type TokenScope, type Violation } from "./types.ts";

export { DEFAULT_CONFIG, designScore };
export type { Edit, LintConfig, Violation };

// ** 는 폴더 여러 겹, * 는 한 칸. 자리표시자를 거쳐서 바꿔야 .* 의 별이 다시 치환되지 않아요.
const globToRe = (g: string) =>
  new RegExp(
    "^" +
      g
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*\//g, "\u0001")
        .replace(/\*\*/g, "\u0002")
        .replace(/\*/g, "[^/]*")
        .replace(/\u0001/g, "(?:.*/)?")
        .replace(/\u0002/g, ".*") +
      "$",
  );
export const matchesAny = (path: string, globs: string[]) => globs.some((g) => globToRe(g).test(path));

const lineIndex = (text: string) => {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return (off: number) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= off) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo + 1, col: off - starts[lo] + 1 };
  };
};

/** 이 규칙이 켜져 있는지. 설정에서 직접 고른 것이 먼저고, 그다음은 기준(토큰)이 있는지, 마지막은 기본 넷과 프리셋이에요 */
export function ruleOn(id: string, cfg: LintConfig): boolean {
  const mode = cfg.rules?.[id];
  if (mode === "off") return false;
  if (mode) return true;
  const kind = cfg.baseline?.kind;
  if (id === "color/token-only" && kind === "none") return false; // 맞대 볼 토큰이 없으면 색을 토큰과 견주지 않아요
  if (id === "token/exists" && (kind === "none" || kind === "design-md" || kind === "tailwind-config")) return false; // 토큰 이름이 실제 CSS 변수가 아니거나 모르면 견줄 수 없어요
  // 간격 단위는 프로젝트가 정해야 견줄 수 있어요. 토큰에서 못 읽었으면 4의 배수라고 짐작하지 않아요(Tailwind 는 기본이 4px 단위)
  if (id === "space/scale" && cfg.spaceStep === undefined && (kind === "css" || kind === "design-md" || kind === "tailwind-config" || kind === "none")) return false;
  if (id === "type/scale" && cfg.typeScale) return true; // 프로젝트가 글자 크기 단계를 정했으면 그대로 지켜요
  return presetRules(cfg.presets).has(id);
}

const scoped = new WeakMap<LintConfig, Map<TokenScope, LintConfig>>();
const headerScopes = new WeakMap<LintConfig, Map<string, TokenScope | null>>();

/** 파일 머리의 주석에서 `ds-tokens: 경로` 를 찾는다. 코드가 시작하기 전의 주석만 봐요(디렉티브 문자열은 건너뜀) */
export function headerTokensPath(text: string): string | null {
  let inBlock = false;
  let n = 0;
  for (const raw of text.split("\n")) {
    if (++n > 30) break;
    const line = raw.trim();
    if (!inBlock && (line === "" || /^["']use [\w ]+["'];?$/.test(line))) continue;
    if (!inBlock && line.startsWith("/*")) inBlock = true;
    if (!inBlock && !line.startsWith("//") && !line.startsWith("<!--")) break;
    const m = line.match(/ds-tokens:\s*([^\s*]+)/);
    if (m && !m[1].startsWith("-->")) return m[1];
    if (inBlock && line.includes("*/")) inBlock = false;
  }
  return null;
}

/** 머리말 경로를 검사 루트 기준 경로로. ./ 와 ../ 로 시작하면 파일이 있는 폴더 기준이에요 */
function resolveHeaderPath(file: string, p: string): string {
  if (!p.startsWith("./") && !p.startsWith("../")) return p.replace(/^\//, "");
  const parts = file.split("/").slice(0, -1);
  for (const seg of p.split("/")) {
    if (seg === "." || seg === "") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return parts.join("/");
}

/** 파일이 쓸 토큰 한 벌을 고른다. 순서: 머리말 주석 `ds-tokens: 경로`, 파일 글롭(files), 가장 깊은 폴더(dir). 없으면 undefined */
function scopeOf(file: string, cfg: LintConfig, text?: string): TokenScope | undefined {
  if (text && host.scopeFromFiles) {
    const hdr = headerTokensPath(text);
    if (hdr) {
      const path = resolveHeaderPath(file, hdr);
      const cache = headerScopes.get(cfg) ?? new Map<string, TokenScope | null>();
      headerScopes.set(cfg, cache);
      if (!cache.has(path)) cache.set(path, host.scopeFromFiles([path], cfg.root ?? "."));
      const hit = cache.get(path);
      if (hit) return hit;
    }
  }
  const scopes = cfg.tokenScopes ?? [];
  const byFile = scopes.find((s) => s.files && matchesAny(file, s.files));
  if (byFile) return byFile;
  let best: TokenScope | undefined;
  for (const s of scopes) {
    if (s.dir !== undefined && (file === s.dir || file.startsWith(`${s.dir}/`)) && (!best || s.dir.length > best.dir!.length)) best = s;
  }
  return best;
}

/** 파일에서 가장 가까운 토큰 한 벌(tokenScopes, 머리말 주석)을 덮어쓴 설정. 해당하는 게 없으면 cfg 그대로예요.
 * 같은 한 벌은 늘 같은 객체를 돌려줘요(프로필 캐시가 설정 객체 단위라서) */
export function scopedConfig(file: string, cfg: LintConfig, text?: string): LintConfig {
  const best = scopeOf(file, cfg, text);
  if (!best) return cfg;
  const byScope = scoped.get(cfg) ?? new Map<TokenScope, LintConfig>();
  scoped.set(cfg, byScope);
  const hit = byScope.get(best);
  if (hit) return hit;
  const { tokenVars: _v, tokenVarsDark: _d, tokenScopes: _s, ...rest } = cfg;
  const next: LintConfig = {
    ...rest,
    tokensCss: best.tokensCss,
    baseline: best.baseline ?? cfg.baseline,
    tokenTheme: best.tokenTheme,
    typeScale: best.typeScale,
    typeTokens: best.typeTokens,
    spaceStep: best.spaceStep,
    spaceAllow: best.spaceAllow,
  };
  byScope.set(best, next);
  return next;
}

/** 소스 문자열 하나를 검사한다. file 은 확장자와 보고용 이름으로만 쓴다. */
export function lintSource(file: string, text: string, cfg: LintConfig = DEFAULT_CONFIG, blocked: Set<string> = new Set()): Violation[] {
  cfg = scopedConfig(file, cfg, text);
  useProfile(profileFor(cfg));
  const ext = /\.[^./\\]*$/.exec(file)?.[0] ?? "";
  const raw: RawHit[] = [];
  // JSX 가 없는 JS, TS 의 색 문자열은 캔버스, 지도 라이브러리처럼 var() 를 못 읽는 곳일 수 있어 자동 수정하지 않는다
  const plainJs = /^\.(js|mjs|ts)$/.test(ext);
  let sup;
  if (/^\.(ts|tsx|js|jsx|mjs)$/.test(ext)) {
    const r = scanTs(file, text, cfg);
    raw.push(...r.hits);
    sup = r.sup;
  } else if (ext === ".css") {
    const r = scanCss(file, text, cfg);
    raw.push(...r.hits);
    sup = r.sup;
  } else if (ext === ".html") {
    const r = scanHtml(file, text, cfg);
    raw.push(...r.hits);
    sup = r.sup;
  } else sup = scanCommentsOnly(text);

  if (/^\.(ts|tsx|js|jsx|mjs|css)$/.test(ext)) raw.push(...tokenExistsFindings(file, text, cfg));

  // 긴 줄표는 어떤 파일이든 글자 그대로 찾는다
  for (let i = text.indexOf(EM_DASH); i >= 0; i = text.indexOf(EM_DASH, i + 1)) {
    const e = emDashEdit(text, i);
    raw.push({ ruleId: "copy/no-emdash", start: i, end: i + 1, message: "긴 줄표(U+2014)를 썼어요", how: "쉼표, 하이픈, 괄호로 바꿔요", messageEn: "An em dash (U+2014) is used", howEn: "Replace it with a comma, hyphen or parentheses", replacement: e.text });
    (raw[raw.length - 1] as RawHit & { editStart?: number; editEnd?: number }).editStart = e.start;
    (raw[raw.length - 1] as RawHit & { editStart?: number; editEnd?: number }).editEnd = e.end;
  }

  demoteMerges(raw, blocked);

  const at = lineIndex(text);
  const out: Violation[] = [];
  const seen = new Set<string>();
  for (const h of raw) {
    const rule = RULE_BY_ID[h.ruleId];
    const mode = cfg.rules?.[h.ruleId];
    if (!ruleOn(h.ruleId, cfg)) continue;
    const scope = cfg.ruleScopes?.[h.ruleId];
    if (scope && !matchesAny(file, scope)) continue;
    const { line, col } = at(h.start);
    const suppressed = isSuppressed(sup, h.ruleId, line);
    if (suppressed && !cfg.reportSuppressed) continue;
    const key = `${h.ruleId}:${h.start}:${h.end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const ex = h as RawHit & { editStart?: number; editEnd?: number };
    out.push({
      file,
      line,
      col,
      ruleId: h.ruleId,
      severity: mode && mode !== "off" ? mode : rule.severity,
      message: h.message,
      how: h.how,
      ...(h.messageEn ? { messageEn: h.messageEn, howEn: h.howEn } : {}),
      ...(h.suggest ? { suggest: true } : {}),
      fix: !suppressed && !(plainJs && h.ruleId === "color/token-only") && h.replacement !== undefined && rule.fix !== "manual" && rule.fix !== "suggest" ? { start: ex.editStart ?? h.start, end: ex.editEnd ?? h.end, text: h.replacement } : undefined,
      snippet: text.slice(h.start, Math.min(h.end, h.start + 60)).replace(/\s+/g, " "),
      ...(suppressed ? { suppressed: true } : {}),
    });
  }
  return out.sort((a, b) => a.line - b.line || a.col - b.col || a.ruleId.localeCompare(b.ruleId));
}

/** 같은 파일에서 서로 다른 색 둘 이상이 한 토큰으로 모이면, 원래 색과 거의 같지 않은 쪽은 자동 수정에서 빼요.
 * 합치면 두 색의 차이가 사라지기 때문이에요. blocked 는 fixSource 가 반복 사이에 들고 가요(먼저 바뀐 쪽이 사라져도 판단이 남게) */
function demoteMerges(raw: RawHit[], blocked: Set<string>) {
  const byTo = new Map<string, Set<string>>();
  for (const h of raw) {
    if (h.replacement === undefined || !h.colorTo || !h.colorFrom) continue;
    (byTo.get(h.colorTo) ?? byTo.set(h.colorTo, new Set()).get(h.colorTo)!).add(h.colorFrom);
  }
  for (const [to, froms] of byTo) if (froms.size > 1) for (const f of froms) blocked.add(`${to}|${f}`);
  for (const h of raw) {
    if (h.replacement === undefined || !h.colorTo || !h.colorFrom || h.exact) continue;
    if (!blocked.has(`${h.colorTo}|${h.colorFrom}`)) continue;
    const others = [...(byTo.get(h.colorTo) ?? [])].filter((c) => c !== h.colorFrom);
    h.replacement = undefined;
    h.suggest = true;
    h.how += ` 같은 파일의 다른 색${others.length ? `(${others.join(", ")})` : ""}도 이 토큰으로 모여서 자동으로 바꾸지 않아요.`;
    if (h.howEn) h.howEn += ` Another color in this file${others.length ? ` (${others.join(", ")})` : ""} also maps to this token, so it is not changed automatically.`;
  }
}

function scanCommentsOnly(text: string) {
  const sup = { file: new Set<string>(), lines: new Map<number, Set<string>>() };
  const m = text.match(/ds-allow-file\s+([\w/,-]+)/);
  if (m) m[1].split(",").forEach((x) => sup.file.add(x));
  return sup;
}

/** 위반 한 줄 끝에 붙는 꼬리표: 자동으로 고쳐지는지, 직접 고쳐야 하는지, 바꿀 값만 제안하는지 */
export function fixLabel(v: Violation): string {
  const mode = RULE_BY_ID[v.ruleId]?.fix;
  if (v.fix) return "[자동 수정]";
  if (mode === "manual") return "[직접 고침]";
  return v.suggest || mode === "suggest" ? "[제안만]" : "";
}

/** 겹치지 않는 수정만 모아 뒤에서부터 적용한다 */
export function applyFixes(text: string, violations: Violation[]): { text: string; applied: Violation[] } {
  const fixes = violations.filter((v) => v.fix).sort((a, b) => a.fix!.start - b.fix!.start || a.fix!.end - b.fix!.end);
  const applied: Violation[] = [];
  let lastEnd = -1;
  const chosen: Violation[] = [];
  for (const v of fixes) {
    if (v.fix!.start < lastEnd) continue;
    chosen.push(v);
    lastEnd = v.fix!.end;
  }
  let out = text;
  for (const v of [...chosen].reverse()) {
    out = out.slice(0, v.fix!.start) + v.fix!.text + out.slice(v.fix!.end);
    applied.push(v);
  }
  return { text: out, applied: applied.reverse() };
}

/** 수정이 더 이상 줄지 않을 때까지 반복해서 적용 (수정이 새 위반을 드러내는 경우 대비, 최대 4번) */
export function fixSource(file: string, text: string, cfg: LintConfig = DEFAULT_CONFIG): { text: string; applied: Violation[]; remaining: Violation[] } {
  let cur = text;
  const applied: Violation[] = [];
  const blocked = new Set<string>();
  for (let i = 0; i < 4; i++) {
    const vs = lintSource(file, cur, cfg, blocked);
    const r = applyFixes(cur, vs);
    if (r.applied.length === 0) break;
    cur = r.text;
    applied.push(...r.applied);
  }
  return { text: cur, applied, remaining: lintSource(file, cur, cfg, blocked) };
}

export function summarize(all: Violation[]) {
  const violations = all.filter((v) => !v.suppressed);
  const byRule: Record<string, number> = {};
  for (const v of violations) byRule[v.ruleId] = (byRule[v.ruleId] ?? 0) + 1;
  const suppressedByRule: Record<string, number> = {};
  for (const v of all) if (v.suppressed) suppressedByRule[v.ruleId] = (suppressedByRule[v.ruleId] ?? 0) + 1;
  return {
    violations: violations.length,
    errors: violations.filter((v) => v.severity === "error").length,
    warnings: violations.filter((v) => v.severity === "warn").length,
    fixable: violations.filter((v) => v.fix).length,
    byRule,
    suppressed: all.length - violations.length,
    suppressedByRule,
  };
}
