// 밝은 테마와 어두운 테마에서 값이 다른 토큰으로 바꾸는 수정은, 상대 색(글자면 바탕, 바탕이면 글자)을 확실히 알고 바꾼 뒤에도 읽힐 때만 자동이에요.
// 기본은 「모름」이에요. 여기서 알아본 선언이 아니거나 상대 색을 하나라도 못 풀면 「제안만」으로 내려요. 브라우저에서도 돌아서 node: 를 가져오지 않아요.
import postcss from "postcss";
import { contrast } from "../../src/tokens/color.ts";
import { AA_NORMAL } from "./contrast-guide.ts";
import { parseSource } from "./host.ts";
import { P, colorToHex, type Theme } from "./palette.ts";
import { colorToHex as colorFnToHex } from "./tokens-read.ts";
import type { Violation } from "./types.ts";

type N = any; // oxc 의 ESTree 노드, postcss 노드

/** 원본에서 색을 적은 자리 */
interface Ref {
  expr: string;
  start: number;
  end: number;
}
type Paint = Ref | "unknown";
/** 요소나 규칙 하나가 정한 색. 비어 있으면 물려받아요 */
interface Decl {
  ink?: Paint;
  bg?: Paint;
  lines: Ref[];
}

interface Analysis {
  /** 알아본 색 자리. 여기에 없는 수정은 자동으로 하지 않아요 */
  known: Ref[];
  /** 함께 읽혀야 하는 글자색과 바탕 */
  pairs: [Paint, Paint][];
  /** CSS, HTML: 글자색만 정한 곳과 바탕만 깐 곳. 어디에 겹칠지 몰라서 바뀌는 색을 모두와 견줘요 */
  loneInks: Set<string>;
  loneBgs: Set<string>;
}

const hexOf = (expr: string, th: Theme) => colorToHex(expr, th) ?? colorFnToHex(expr);
const isColor = (v: string) => /^var\(\s*--/.test(v) || /^#[0-9a-f]+$/i.test(v) || colorFnToHex(v) !== null;
const INHERITS = /^(inherit|currentcolor|unset)$/i;
const SEE_THROUGH = /^(none|transparent|inherit|unset)$/i;

function inkFrom(value: string, start: number, end: number): Paint | undefined {
  const v = value.trim();
  if (INHERITS.test(v)) return undefined;
  return isColor(v) ? { expr: v, start, end } : "unknown";
}
function bgFrom(value: string, start: number, end: number): Paint | undefined {
  const v = value.trim();
  if (SEE_THROUGH.test(v)) return undefined;
  return isColor(v) ? { expr: v, start, end } : "unknown";
}

// ---------- class="" ----------

const TEXT_NOT_COLOR = /^text-((xs|sm|base|lg|xl|[2-9]xl)(\/.+)?|\[\d*\.?\d+(px|rem|em)\]|left|center|right|justify|start|end|ellipsis|clip|wrap|nowrap|balance|pretty)$/;
/** 색을 정하지 않는 Tailwind 유틸리티. 여기에 없는 이름은 프로젝트 CSS 가 색을 줄 수 있어서 모름이에요 */
const PLAIN_UTILITY = /^(flex|grid|block|inline|hidden|relative|absolute|fixed|sticky|static|border|rounded|shadow|truncate|underline|overline|italic|uppercase|lowercase|capitalize|container|isolate|grow|shrink|antialiased|contents|group|peer|outline|ring|transition|transform|resize|filter|blur|grayscale|invert|sepia|visible|invisible)$/;
const SIZED_UTILITY = /^-?(p[xytrblse]?|m[xytrblse]?|w|h|min|max|size|flex|grid|gap|items|justify|self|content|place|rounded|shadow|font|leading|tracking|space|col|row|columns|overflow|overscroll|z|top|left|right|bottom|start|end|inset|opacity|cursor|transition|duration|delay|ease|animate|whitespace|break|object|aspect|order|grow|shrink|basis|list|line|select|pointer|scale|rotate|translate|skew|origin|will|backdrop|blur|brightness|saturate|snap|scroll|touch|resize|appearance|align|table|float|clear|box|isolation|mix|drop|sr|not|auto|indent|hyphens|inline|underline|border|outline|ring|divide|decoration|fill|stroke|caret|accent|normal|tabular|lining|oldstyle|proportional|slashed|diagonal)-/;

/** Tailwind 클래스 글에서 색을 읽어요. 모르는 색 클래스나 변형(dark:, hover:), 프로젝트 자체 클래스가 있으면 그쪽 색은 모름이에요 */
function classDecl(value: string, offset: number): Decl {
  const out: Decl = { lines: [] };
  const seen = { ink: false, bg: false };
  for (const m of value.matchAll(/\S+/g)) {
    const t = m[0];
    const start = offset + m.index;
    const end = start + t.length;
    const bare = t.replace(/\[[^\]]*\]/g, "[]");
    const variant = bare.includes(":");
    const base = variant ? t.slice(t.length - bare.slice(bare.lastIndexOf(":") + 1).length) : t.replace(/^!/, "");
    const arb = /^(text|bg|border(?:-[trblxyse])?|ring|outline|divide|decoration)-\[(?:color:)?(.+)\]$/.exec(base);
    const color = arb ? arb[2].replace(/_/g, " ") : null;
    if (/^text-/.test(base)) {
      if (TEXT_NOT_COLOR.test(base)) continue;
      out.ink = !variant && !seen.ink && color && isColor(color) ? { expr: color, start, end } : "unknown";
      seen.ink = true;
    } else if (/^(bg|from|via|to)-/.test(base)) {
      if (base === "bg-transparent" || base === "bg-none") continue;
      out.bg = !variant && !seen.bg && arb?.[1] === "bg" && color && isColor(color) ? { expr: color, start, end } : "unknown";
      seen.bg = true;
    } else if (arb && color && isColor(color)) {
      if (!variant) out.lines.push({ expr: color, start, end });
    } else if (!variant && !PLAIN_UTILITY.test(base) && !SIZED_UTILITY.test(base)) {
      out.ink ??= "unknown";
      out.bg ??= "unknown";
    }
  }
  return out;
}

// ---------- TSX, JSX ----------

const jsxName = (n: N): string => (n?.type === "JSXMemberExpression" ? `${jsxName(n.object)}.${jsxName(n.property)}` : n?.type === "JSXNamespacedName" ? `${n.namespace.name}:${n.name.name}` : (n?.name ?? ""));

/** 인라인 style={{}} 객체와 class 글에서 이 요소가 정하는 색 */
function elementDecl(el: N, text: string): Decl {
  let cls: Decl = { lines: [] };
  const style: Decl = { lines: [] };
  let opaque = false;
  for (const a of el.openingElement.attributes as N[]) {
    if (a.type !== "JSXAttribute") {
      opaque = true; // {...props}
      continue;
    }
    const name = jsxName(a.name);
    if (name === "dangerouslySetInnerHTML") opaque = true;
    if (name === "className" || name === "class") {
      const v = a.value;
      if (v?.type === "Literal" && typeof v.value === "string" && text.slice(v.start + 1, v.end - 1) === v.value) cls = classDecl(v.value, v.start + 1);
      else opaque = true;
    }
    if (name !== "style") continue;
    const obj = a.value?.expression;
    if (obj?.type !== "ObjectExpression") {
      opaque = true;
      continue;
    }
    for (const p of obj.properties as N[]) {
      if (p.type !== "Property" || p.computed) {
        opaque = true;
        continue;
      }
      const key = String(p.key.name ?? p.key.value);
      const lit = p.value.type === "Literal" && typeof p.value.value === "string" ? p.value : null;
      if (key === "color") style.ink = lit ? inkFrom(lit.value, lit.start, lit.end) : "unknown";
      else if (key === "background" || key === "backgroundColor") style.bg = lit ? bgFrom(lit.value, lit.start, lit.end) : "unknown";
      else if (key === "backgroundImage") style.bg = "unknown";
      else if (/^(border|outline)/.test(key) && lit) style.lines.push({ expr: lit.value, start: lit.start, end: lit.end });
    }
  }
  // 인라인 style 이 class 보다 먼저예요
  const ink = style.ink ?? (opaque ? "unknown" : cls.ink);
  const bg = style.bg ?? (opaque ? "unknown" : cls.bg);
  return { ink, bg, lines: [...cls.lines, ...style.lines] };
}

/** 브라우저가 따로 색을 주는 요소 */
const OWN_INK = /^(a|button|input|textarea|select|option)$/;
const OWN_BG = /^(button|input|textarea|select|option|mark)$/;

function analyzeJsx(file: string, text: string, out: Analysis) {
  const program = parseSource(file, text, "tsx").program;
  const remember = (d: Decl) => out.known.push(...[d.ink, d.bg, ...d.lines].filter((r): r is Ref => !!r && r !== "unknown"));
  type Env = { ink: Paint; bg: Paint };
  const NOWHERE: Env = { ink: "unknown", bg: "unknown" };
  const leaf = (env: Env) => out.pairs.push([env.ink, env.bg]);
  /** 안에 무엇이 그려질지 모르는 자리(컴포넌트, {children}, map) */
  const blind = (env: Env) => out.pairs.push([env.ink, "unknown"], ["unknown", env.bg]);

  const find = (n: N) => {
    if (!n || typeof n !== "object") return;
    if (n.type === "JSXElement" || n.type === "JSXFragment") return element(n, NOWHERE);
    for (const k of Object.keys(n)) if (k !== "start" && k !== "end") find(n[k]);
  };
  const child = (c: N, env: Env) => {
    if (c.type === "JSXText") {
      if (c.value.trim()) leaf(env);
    } else if (c.type === "JSXElement" || c.type === "JSXFragment") element(c, env);
    else if (c.type === "JSXExpressionContainer") child(c.expression, env);
    else if (c.type === "Literal") {
      if (typeof c.value === "string" || typeof c.value === "number") leaf(env);
    } else if (c.type === "TemplateLiteral") leaf(env);
    else if (c.type === "ConditionalExpression") {
      child(c.consequent, env);
      child(c.alternate, env);
    } else if (c.type === "LogicalExpression") child(c.right, env);
    else if (c.type !== "JSXEmptyExpression") {
      blind(env);
      find(c);
    }
  };
  const element = (el: N, env: Env) => {
    if (el.type === "JSXFragment") {
      for (const c of el.children) child(c, env);
      return;
    }
    const tag = jsxName(el.openingElement.name);
    const fragment = tag === "Fragment" || tag === "React.Fragment";
    const icon = /(Regular|Filled|Icon)$/.test(tag);
    const intrinsic = /^[a-z]/.test(tag) || /^motion\.[a-z]+$/.test(tag);
    const base = tag.replace(/^motion\./, "");
    if (icon) return void leaf(env);
    find(el.openingElement.attributes);
    if (!fragment && (!intrinsic || base === "svg")) {
      blind(env);
      for (const c of el.children) child(c, NOWHERE);
      return;
    }
    const d = elementDecl(el, text);
    remember(d);
    const here: Env = { ink: d.ink ?? (OWN_INK.test(base) ? "unknown" : env.ink), bg: d.bg ?? (OWN_BG.test(base) ? "unknown" : env.bg) };
    // 모르는 색은 비쳐 보이거나 물려받을 수도 있어서, 바깥 색도 상대를 모르는 것으로 쳐요
    if (here.bg === "unknown") out.pairs.push(["unknown", env.bg]);
    if (here.ink === "unknown") out.pairs.push([env.ink, "unknown"]);
    if (/^(input|textarea|select)$/.test(base)) leaf(here);
    if (/^(img|video|canvas|iframe)$/.test(base)) return;
    for (const c of el.children) child(c, here);
  };
  find(program);
}

// ---------- CSS, HTML ----------

const DARK_SCOPE = /\.dark\b|theme-dark|dark-mode|data-(theme|mode|color-scheme)\s*=\s*["']?dark|prefers-color-scheme\s*:\s*dark/;
const scopeText = (n: N): string => (n && n.type !== "root" ? `${n.selector ?? n.params ?? ""} ${scopeText(n.parent)}` : "");

/** 규칙이나 태그 하나. 글자색과 바탕을 함께 정했을 때만 짝이고, 하나만 정했으면 상대를 몰라요 */
function block(d: Decl, out: Analysis) {
  out.known.push(...d.lines);
  const { ink, bg } = d;
  if (ink && ink !== "unknown") out.known.push(ink);
  if (bg && bg !== "unknown") out.known.push(bg);
  if (ink && bg) out.pairs.push([ink, bg]);
  else if (ink) {
    out.pairs.push([ink, "unknown"]);
    out.loneInks.add(ink === "unknown" ? ink : ink.expr);
  } else if (bg) {
    out.pairs.push(["unknown", bg]);
    out.loneBgs.add(bg === "unknown" ? bg : bg.expr);
  }
}

function cssDecls(css: string, offset: number): Decl[] {
  let root: postcss.Root;
  try {
    root = postcss.parse(css);
  } catch {
    return [];
  }
  const out: Decl[] = [];
  const visit = (container: N) => {
    const d: Decl = { lines: [] };
    for (const n of container.nodes ?? []) {
      if (n.type !== "decl") {
        visit(n);
        continue;
      }
      const prop = n.prop.toLowerCase();
      const start = offset + n.source.start.offset + n.prop.length + (n.raws.between?.length ?? 1);
      const end = start + n.value.length;
      if (prop === "color") d.ink = inkFrom(n.value, start, end);
      else if (prop === "background" || prop === "background-color") d.bg = bgFrom(n.value, start, end);
      else if (prop === "background-image") d.bg = "unknown";
      else if (/^(border|outline)/.test(prop)) d.lines.push({ expr: n.value, start, end });
    }
    // 어두운 테마에만 거는 규칙은 알아본 자리에 넣지 않아요. 바꾸면 그 테마의 값이 따로 움직여요
    if ((d.ink || d.bg || d.lines.length) && !DARK_SCOPE.test(scopeText(container))) out.push(d);
  };
  visit(root);
  return out;
}

function analyzeHtml(text: string, out: Analysis) {
  // 위치를 지키며 주석을 가려요
  const masked = text.replace(/<!--[\s\S]*?-->/g, (s) => s.replace(/[^\n]/g, " "));
  for (const m of masked.matchAll(/(<style\b[^>]*>)([\s\S]*?)<\/style\s*>/gi)) for (const d of cssDecls(m[2], m.index + m[1].length)) block(d, out);
  for (const tag of masked.matchAll(/<[a-zA-Z][\w:-]*(?:"[^"]*"|'[^']*'|[^"'<>])*>/g)) {
    let cls: Decl = { lines: [] };
    let style: Decl = { lines: [] };
    for (const a of tag[0].matchAll(/\s(class|style)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const value = a[2] ?? a[3];
      const at = tag.index + a.index + a[0].length - 1 - value.length;
      if (a[1].toLowerCase() === "class") cls = classDecl(value, at);
      else style = cssDecls(`_{${value}}`, at - 2)[0] ?? style;
    }
    // class 만 있는 태그의 프로젝트 클래스는 <style> 이나 CSS 파일에서 규칙으로 보여요
    const real = (p: Paint | undefined) => (p === "unknown" ? undefined : p);
    block({ ink: style.ink ?? real(cls.ink), bg: style.bg ?? real(cls.bg), lines: [...cls.lines, ...style.lines] }, out);
  }
}

// ---------- 판정 ----------

const rawValue = (name: string, th: Theme) => {
  let cur = P.vars[th]?.[name];
  for (let i = 0; i < 8; i++) {
    const m = cur?.match(/^var\((--[\w-]+)\)$/);
    if (!m) break;
    cur = P.vars[th]?.[m[1]];
  }
  return cur;
};
/** 이 글이 가리키는 토큰이 테마마다 값이 다른지 */
const variesByTheme = (s: string) => P.themes.length > 1 && [...s.matchAll(/var\(\s*(--[\w-]+)/g)].some((m) => P.themes.some((th) => rawValue(m[1], th) !== rawValue(m[1], P.themes[0])));

/** 두 테마에서 낮은 쪽 대비. 못 풀면 null */
function lowest(ink: string, bg: string): number | null {
  let out: number | null = null;
  for (const th of P.themes) {
    const f = hexOf(ink, th);
    const b = hexOf(bg, th);
    if (!f || !b) return null;
    const r = contrast(f, b);
    if (out === null || r < out) out = r;
  }
  return out;
}

/** 확실하지 않은 두 테마 수정을 골라요. 돌려준 위반은 「제안만」으로 내려야 해요 */
export function unsureThemeFixes(file: string, text: string, found: Violation[]): Violation[] {
  const candidates = found.filter((v) => v.ruleId.startsWith("color/") && v.fix && variesByTheme(v.fix.text));
  if (!candidates.length) return [];
  const a: Analysis = { known: [], pairs: [], loneInks: new Set(), loneBgs: new Set() };
  const ext = /\.[^./\\]*$/.exec(file)?.[0] ?? "";
  if (/^\.(tsx|jsx|js|mjs|ts)$/.test(ext)) analyzeJsx(file, text, a);
  else if (ext === ".css") for (const d of cssDecls(text, 0)) block(d, a);
  else if (ext === ".html") analyzeHtml(text, a);

  // 색 자리마다 걸린 수정을 찾아 둬요. 자리를 시작 위치로 줄 세워 한 번에 맞춰요
  const byStart = [...candidates].sort((x, y) => x.fix!.start - y.fix!.start);
  const firstFrom = (pos: number) => {
    let lo = 0;
    let hi = byStart.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (byStart[mid].fix!.start < pos) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const inside = (r: Paint): Violation | undefined => {
    if (r === "unknown") return undefined;
    const v = byStart[firstFrom(r.start)];
    return v && v.fix!.start < r.end ? v : undefined;
  };

  const covered = new Set<Violation>();
  for (const r of a.known) for (let i = firstFrom(r.start); i < byStart.length && byStart[i].fix!.start < r.end; i++) covered.add(byStart[i]);
  const unsure = new Set(candidates.filter((v) => !covered.has(v)));

  const ratios = new Map<string, number | null>();
  const ratio = (ink: string, bg: string) => {
    const k = `${ink}|${bg}`;
    if (!ratios.has(k)) ratios.set(k, lowest(ink, bg));
    return ratios.get(k)!;
  };
  /** 바꾼 뒤에도 읽히는지. 원래부터 기준에 못 미치던 짝은 더 나빠지지만 않으면 돼요 */
  const readable = (ink: [string, string], bg: [string, string]) => {
    const after = ratio(ink[1], bg[1]);
    return after !== null && after >= Math.min(AA_NORMAL, ratio(ink[0], bg[0]) ?? AA_NORMAL);
  };
  const exprs = (r: Ref, v: Violation | undefined): [string, string] => [r.expr, (v && !unsure.has(v) && /(?<!rgb\()var\(--[\w-]+\)/.exec(v.fix!.text)?.[0]) || r.expr];

  for (;;) {
    const before = unsure.size;
    const memo = new Map<string, boolean>();
    const onAll = (kind: "ink" | "bg", e: [string, string]) => {
      const k = `${kind}|${e[0]}|${e[1]}`;
      if (!memo.has(k)) memo.set(k, [...(kind === "ink" ? a.loneBgs : a.loneInks)].every((o) => o !== "unknown" && readable(kind === "ink" ? e : [o, o], kind === "ink" ? [o, o] : e)));
      return memo.get(k)!;
    };
    for (const [ink, bg] of a.pairs) {
      const vi = inside(ink);
      const vb = inside(bg);
      const changing = [vi, vb].filter((v): v is Violation => !!v && !unsure.has(v));
      if (!changing.length) continue;
      if (ink === "unknown" || bg === "unknown") {
        changing.forEach((v) => unsure.add(v));
        continue;
      }
      const i = exprs(ink, vi);
      const b = exprs(bg, vb);
      if (!readable(i, b)) changing.forEach((v) => unsure.add(v));
      else {
        if (vi && i[0] !== i[1] && !onAll("ink", i)) unsure.add(vi);
        if (vb && b[0] !== b[1] && !onAll("bg", b)) unsure.add(vb);
      }
    }
    if (unsure.size === before) return [...unsure];
  }
}
