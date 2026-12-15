// CSS 정적 검사. postcss 로 선언을 훑는다.
import postcss from "postcss";
import type { Declaration, Rule as CssRule } from "postcss";
import { colorDistance, P } from "./palette.ts";
import { contrastGuide, isLargeText, weightOf } from "./contrast-guide.ts";
import { classFindings as _unused, closeParen, colorFinding, colorLiterals, emDashEdit, haeyoFindings as _h, sizeFinding, spaceFindingsInValue, SPACE_PROP, TOUCH_SCOPE_HINT, TOUCH_SCOPE_HINT_EN, type Finding } from "./detect.ts";
import { addComment, newSuppressions, type Suppressions } from "./suppress.ts";
import { colorToHex, isThemeAtRule, isTokenSelector } from "./tokens-read.ts";
import { roleOfCssProp, type RawHit } from "./ts.ts";
import type { LintConfig } from "./types.ts";

void _unused;
void _h;
void emDashEdit;

// ---- 아주 작은 길이 계산기: px, var(), max(), min(), calc(a + b) ----
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function evalLength(value: string, locals: Record<string, string>, depth = 0): number | null {
  const s = value.trim();
  if (depth > 8) return null;
  let m = s.match(/^(-?\d*\.?\d+)(px|rem)$/);
  if (m) return parseFloat(m[1]) * (m[2] === "rem" ? 16 : 1);
  if (s === "0") return 0;
  m = s.match(/^var\((--[\w-]+)(?:\s*,\s*(.*))?\)$/s);
  if (m) {
    const raw = locals[m[1]] ?? P.vars[P.themes[0]]?.[m[1]] ?? m[2];
    return raw === undefined ? null : evalLength(raw, locals, depth + 1);
  }
  m = s.match(/^(max|min)\((.*)\)$/s);
  if (m) {
    const parts = splitTop(m[2]).map((p) => evalLength(p, locals, depth + 1));
    if (parts.some((p) => p === null)) return null;
    return m[1] === "max" ? Math.max(...(parts as number[])) : Math.min(...(parts as number[]));
  }
  m = s.match(/^calc\((.*)\)$/s);
  if (m) {
    const t = m[1].match(/^(.+?)\s+([+-])\s+(.+)$/s);
    if (!t) return null;
    const a = evalLength(t[1], locals, depth + 1);
    const b = evalLength(t[3], locals, depth + 1);
    return a === null || b === null ? null : t[2] === "+" ? a + b : a - b;
  }
  return null;
}

/** 위아래 안쪽 여백(px). 하나도 안 적었거나 값을 못 읽으면 null */
function paddingY(get: (p: string) => Declaration | undefined, locals: Record<string, string>): number | null {
  let top = 0;
  let bottom = 0;
  let seen = false;
  const parts = (d: Declaration) => d.value.trim().split(/\s+(?![^(]*\))/).map((x) => evalLength(x, locals));
  const sh = get("padding");
  if (sh) {
    const p = parts(sh);
    if (p.some((x) => x === null) || p.length > 4) return null;
    const n = p as number[];
    top = n[0];
    bottom = n.length === 1 ? n[0] : n.length === 2 ? n[0] : n[2];
    seen = true;
  }
  const blk = get("padding-block");
  if (blk) {
    const p = parts(blk);
    if (p.some((x) => x === null) || p.length > 2) return null;
    const n = p as number[];
    top = n[0];
    bottom = n[n.length - 1];
    seen = true;
  }
  for (const [prop, side] of [["padding-top", "t"], ["padding-block-start", "t"], ["padding-bottom", "b"], ["padding-block-end", "b"]] as const) {
    const d = get(prop);
    if (!d) continue;
    const px = evalLength(d.value, locals);
    if (px === null) return null;
    if (side === "t") top = px;
    else bottom = px;
    seen = true;
  }
  return seen ? top + bottom : null;
}

/** 높이를 안 적은 규칙의 높이 어림: 위아래 여백 + 글자 크기 × 줄 높이(안 적으면 1.2). 여백이나 글자 크기를 모르면 null */
function estimateHeight(get: (p: string) => Declaration | undefined, locals: Record<string, string>): number | null {
  const pad = paddingY(get, locals);
  const fsDecl = get("font-size");
  if (pad === null || !fsDecl) return null;
  const fs = evalLength(fsDecl.value, locals);
  if (fs === null) return null;
  const lhDecl = get("line-height");
  let line = fs * 1.2;
  if (lhDecl && /^\d*\.?\d+$/.test(lhDecl.value.trim())) line = fs * parseFloat(lhDecl.value);
  else if (lhDecl) line = evalLength(lhDecl.value, locals) ?? line;
  return pad + line;
}

const PRESS_SELECTOR = /(^|[\s>+~,])(button|a|summary)([\s.:#[,]|$)|\[role=["']?(button|tab|switch|checkbox|radio|menuitem|option)|\[type=["']?(checkbox|radio|button|submit)/;

export function scanCss(file: string, text: string, cfg: LintConfig): { hits: RawHit[]; sup: Suppressions } {
  const hits: RawHit[] = [];
  const sup = newSuppressions();
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") lineStarts.push(i + 1);
  void lineStarts;
  let root: postcss.Root;
  try {
    root = postcss.parse(text, { from: file });
  } catch {
    return { hits, sup };
  }
  root.walkComments((c) => addComment(sup, c.text, c.source!.start!.line, c.source!.end!.line));

  const pushAt = (ruleId: string, start: number, end: number, message: string, how: string, replacement?: string, en?: { messageEn: string; howEn: string }) => hits.push({ ruleId, start, end, message, how, replacement, ...en });
  const valueStartOf = (d: Declaration) => d.source!.start!.offset + d.prop.length + (d.raws.between?.length ?? 1);

  root.walkDecls((d) => {
    const prop = d.prop.toLowerCase();
    const vs = valueStartOf(d);
    const value = d.value;
    if (d.raws.value?.raw && d.raws.value.raw !== value) return; // 주석이 낀 값은 위치가 어긋나므로 건너뛴다

    // color/token-only. :root, 어두운 테마, @theme 의 커스텀 속성은 토큰을 정의하는 자리라서 건너뛴다
    const defines = prop.startsWith("--") && ((d.parent?.type === "rule" && isTokenSelector((d.parent as CssRule).selector)) || isThemeAtRule(d.parent));
    if (!defines) {
      const lits = colorLiterals(value);
      const whole = lits.length === 1 && lits[0].start === 0 && lits[0].end === value.length;
      // 같은 이름의 토큰이 이미 같은 색이면 다시 적은 것뿐이라 알릴 것이 없어요
      const own = prop.startsWith("--") ? P.vars[P.themes[0]]?.[prop] : undefined;
      const ownHex = own ? colorToHex(own) : null;
      for (const hit of lits) {
        const hitHex = ownHex && whole ? colorToHex(hit.text) : null;
        if (ownHex && hitHex && colorDistance(ownHex, hitHex) < 0.005) continue;
        const gradient = /gradient\(/.test(value);
        const decorative = gradient || /shadow/.test(prop);
        const f = colorFinding(hit, { role: roleOfCssProp(prop), maxDistance: cfg.maxColorDistance, wholeValue: whole, decorative, gradient, ...(prop.startsWith("--") ? { self: prop } : {}) });
        // --x: #fff 같은 변수 선언은 토큰을 정의하는 자리라서 값을 var() 로 바꾸면 자기 자신을 가리켜요. 자동 수정하지 않아요
        if (prop.startsWith("--") && f.replacement !== undefined) {
          delete f.replacement;
          delete f.colorFrom;
          delete f.colorTo;
          f.suggest = true;
        }
        hits.push({ ...f, start: vs + f.start, end: vs + f.end });
      }
    }
    // type/scale
    if (prop === "font-size") {
      const m = value.match(/^(-?\d*\.?\d+)(px|rem)$/);
      if (m) {
        const f = sizeFinding(parseFloat(m[1]) * (m[2] === "rem" ? 16 : 1), 0, value.length, "css");
        if (f) pushAt(f.ruleId, vs, vs + value.length, f.message, f.how, f.replacement, { messageEn: f.messageEn!, howEn: f.howEn! });
      }
    }
    // space/scale
    if (SPACE_PROP.test(prop)) {
      for (const f of spaceFindingsInValue(value)) pushAt(f.ruleId, vs + f.start, vs + f.end, f.message, f.how, f.replacement, { messageEn: f.messageEn!, howEn: f.howEn! });
    }
  });

  // 키가 같은 ::after 로 누르는 영역을 넓힌 선택자
  const expanded = new Set<string>();
  root.walkRules((r) => {
    if (!/::?(after|before)/.test(r.selector)) return;
    let big = false;
    r.walkDecls((d) => {
      if (/^(min-)?(height|block-size)$/.test(d.prop) && (evalLength(d.value, {}) ?? 0) >= P.touchMinPx) big = true;
    });
    if (big) r.selector.split(",").forEach((s) => expanded.add(s.replace(/::?(after|before)/g, "").trim()));
  });

  root.walkRules((r: CssRule) => {
    const decls = (r.nodes ?? []).filter((n): n is Declaration => n.type === "decl");
    if (decls.length === 0) return;
    const locals: Record<string, string> = {};
    for (const d of decls) if (d.prop.startsWith("--")) locals[d.prop] = d.value;
    const get = (p: string) => decls.find((d) => d.prop === p);

    // touch/min-44
    const sels = r.selector.split(",").map((s) => s.trim());
    const pressable = decls.some((d) => d.prop === "cursor" && d.value === "pointer") || sels.some((s) => PRESS_SELECTOR.test(s));
    const exempt = sels.some((s) => expanded.has(s) || /hit-44/.test(s));
    if (pressable && !exempt && !/::?(after|before)/.test(r.selector)) {
      let eff: number | null = null;
      let at: Declaration | null = null;
      for (const p of ["height", "min-height", "block-size", "min-block-size"]) {
        const d = get(p);
        if (!d) continue;
        const px = evalLength(d.value, locals);
        if (px === null || px === 0) continue; // 0 은 「정해진 높이 없음」(min-height: 0)
        eff = Math.max(eff ?? 0, px);
        if (!at || px < (evalLength(at.value, locals) ?? Infinity)) at = d;
      }
      let estimated = false;
      if (eff === null) {
        // 높이를 안 적었으면 위아래 안쪽 여백 + 글자 크기 × 줄 높이로 어림해요. 둘 다 적혀 있을 때만요
        const est = estimateHeight(get, locals);
        if (est !== null) {
          eff = est;
          estimated = true;
        }
      }
      if (eff !== null && eff < P.touchMinPx) {
        const target = at ?? get("padding") ?? get("padding-top") ?? get("padding-block") ?? get("font-size")!;
        const vs = valueStartOf(target);
        const shown = `${estimated ? "약 " : ""}${estimated ? Math.round(eff) : Math.round(eff * 10) / 10}px`;
        pushAt("touch/min-44", vs, vs + target.value.length, `버튼 높이가 ${shown} 라 손가락으로 누르기 어려워요`, `${P.touchMinPx}px 이상으로 키우거나, 보이는 크기는 두고 ::after 로 누르는 영역만 ${P.touchMinPx}px 로 넓혀요. ${TOUCH_SCOPE_HINT}`, undefined, { messageEn: `The button is ${estimated ? "about " : ""}${estimated ? Math.round(eff) : Math.round(eff * 10) / 10}px tall, which is hard to press with a finger`, howEn: `Raise it to ${P.touchMinPx}px or more, or keep the visible size and widen only the tap area to ${P.touchMinPx}px with ::after. ${TOUCH_SCOPE_HINT_EN}` });
      }
    }

    // contrast/aa
    const fg = get("color");
    const bg = get("background") ?? get("background-color");
    if (fg && bg) {
      const fs = get("font-size");
      const px = fs ? evalLength(fs.value, locals) : null;
      const g = contrastGuide(fg.value, bg.value, isLargeText(px, weightOf(get("font-weight")?.value)));
      if (g) {
        const vs = valueStartOf(fg);
        pushAt("contrast/aa", vs, vs + fg.value.length, g.message, g.how, undefined, { messageEn: g.messageEn, howEn: g.howEn });
      }
    }
  });
  void closeParen;
  void (null as Finding | null);
  return { hits, sup };
}
