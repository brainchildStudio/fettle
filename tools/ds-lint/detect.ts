// 문자열 한 조각에서 규칙 위반을 찾는 순수 함수 모음. TSX, CSS 검사기가 함께 쓴다.
// 반환하는 start, end 는 넘긴 문자열 안의 위치예요. 호출한 쪽이 원본 위치를 더해요.
import { BUTTON_NOUN, HAEYO_HINT, HAPSYO_HINT } from "../../rules/rules.ts";
import { P, isHex, nearestStep, nearestToken, normHex, resolveVar, round4, sameFamily, type Role, v } from "./palette.ts";

export interface Finding {
  ruleId: string;
  start: number;
  end: number;
  message: string;
  how: string;
  messageEn?: string;
  howEn?: string;
  replacement?: string;
  /** 바꿀 토큰은 있지만 자동으로는 안 바꾸는 경우(확인 뒤 직접). 출력에 [제안만] 으로 보여요 */
  suggest?: boolean;
  /** 색을 토큰으로 바꾸는 후보일 때 원래 색(#rrggbb), 가리키는 토큰 이름, 거의 같은 색인지. 같은 파일에서 다른 색 둘이 한 토큰으로 모이는지 보는 데 써요 */
  colorFrom?: string;
  colorTo?: string;
  exact?: boolean;
}

// ---------- 색 ----------

const FN_COLOR = /(?<![A-Za-z0-9-])(rgba?|hsla?|oklch|oklab|lch|lab|hwb)\(/g;
const HEX_ANY = /(?<![\w&#])#([0-9a-fA-F]{3,8})(?![\w-])/g;

/** 닫는 괄호까지의 끝 위치(닫는 괄호 다음). 못 찾으면 -1 */
export function closeParen(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && --depth === 0) return i + 1;
  }
  return -1;
}

export interface ColorHit {
  start: number;
  end: number;
  text: string;
  kind: "hex" | "fn";
}

/** 값 문자열 안의 색 리터럴. url(...) 안은 건너뛴다. */
export function colorLiterals(s: string): ColorHit[] {
  const hits: ColorHit[] = [];
  const skip: [number, number][] = [];
  for (const m of s.matchAll(/url\(/g)) {
    const end = closeParen(s, m.index! + 3);
    if (end > 0) skip.push([m.index!, end]);
  }
  const inSkip = (i: number) => skip.some(([a, b]) => i >= a && i < b);
  for (const m of s.matchAll(HEX_ANY)) {
    const len = m[1].length;
    if (![3, 4, 6, 8].includes(len) || inSkip(m.index!)) continue;
    hits.push({ start: m.index!, end: m.index! + m[0].length, text: m[0], kind: "hex" });
  }
  for (const m of s.matchAll(FN_COLOR)) {
    if (inSkip(m.index!)) continue;
    const end = closeParen(s, m.index! + m[0].length - 1);
    if (end < 0) continue;
    const text = s.slice(m.index!, end);
    if (/var\(/.test(text)) continue; // rgb(var(--ink-rgb) / .2) 는 토큰을 거친 색이에요
    hits.push({ start: m.index!, end, text, kind: "fn" });
  }
  return hits.sort((a, b) => a.start - b.start);
}

export interface ColorOpts {
  role: Role;
  maxDistance: number;
  /** 이 값 전체를 바꿀 수 있는 자리인지 (값이 색 하나로만 이뤄진 경우) */
  wholeValue: boolean;
  /** 그라데이션, 그림자 안이라 자동 수정하지 않는 자리 */
  decorative: boolean;
  /** 그라데이션 안의 색. 앱 토큰 모드에서도 자동으로 바꾸지 않아요 */
  gradient?: boolean;
  /** 이 값을 적고 있는 변수 이름(--card: #fff). 자기 자신을 가리키는 치환은 후보에서 빼요 */
  self?: string;
  /** 바꿀 때 감쌀 방법: Tailwind 대괄호 값이면 [color:var(--x)] 꼴로 */
  wrap?: (token: string) => string;
}

/** 알파가 있는 색(#rrggbbaa, rgba())를 (r, g, b, 알파)로 읽는다. 못 읽으면 null */
function parseAlphaColor(text: string): { hex: string; alpha: number } | null {
  const h = text.match(/^#([0-9a-f]{4}|[0-9a-f]{8})$/i);
  if (h) {
    const x = h[1].length === 4 ? h[1].split("").map((c) => c + c).join("") : h[1];
    return { hex: `#${x.slice(0, 6).toLowerCase()}`, alpha: parseInt(x.slice(6), 16) / 255 };
  }
  const f = text.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i);
  if (!f) return null;
  const [r, g, b] = [f[1], f[2], f[3]].map(Number);
  if (r > 255 || g > 255 || b > 255) return null;
  const a = f[4] === undefined ? 1 : f[5] ? parseFloat(f[4]) / 100 : parseFloat(f[4]);
  return { hex: `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`, alpha: a };
}

export const alphaText = (a: number) => String(Math.round(a * 1000) / 1000).replace(/^0\./, ".");

type Tier = "auto" | "suggest" | "far";

/** 가까운 토큰까지의 거리와 색 계열로 자동, 제안, 알림만 중 어디인지 가려요 */
function tierOf(hex: string, near: { value: string; distance: number }, autoMax: number): Tier {
  if (near.distance <= autoMax && sameFamily(hex, near.value)) return "auto";
  return near.distance <= Math.max(autoMax, P.suggestDistance) ? "suggest" : "far";
}

const SHADOW_TOKEN = /^--(shadow|elevation)/;

export function colorFinding(hit: ColorHit, o: ColorOpts): Finding {
  const base = { ruleId: "color/token-only", start: hit.start, end: hit.end };
  const msg = `토큰에 없는 색 ${hit.text} 를 직접 썼어요`;
  const colorMsgEn = { message: msg, messageEn: `Color value ${hit.text} is written directly in code` };
  const alphaForm = hit.kind === "fn" || normHex(hit.text) === null || hit.text.length === 9 || hit.text.length === 5;
  if (alphaForm) {
    // 알파 색: 앱이 rgb 채널 토큰(--이름-rgb)을 갖고 있으면 그걸로 옮긴다
    const al = P.channelSuffix ? parseAlphaColor(hit.text) : null;
    if (al) {
      const hasChan = (n: string) => P.vars[P.themes[0]]?.[`${n}${P.channelSuffix}`] !== undefined;
      const near = nearestToken(al.hex, o.role, (n) => n !== o.self && (al.alpha >= 1 || hasChan(n)), o.maxDistance);
      if (near && near.distance <= Math.max(o.maxDistance, P.suggestDistance) && (al.alpha >= 1 || hasChan(near.name))) {
        const chan = `${near.name}${P.channelSuffix}`;
        const tok = al.alpha >= 1 ? v(near.name) : `rgb(var(${chan}) / ${alphaText(al.alpha)})`;
        const tier = tierOf(al.hex, near, o.maxDistance);
        const meta = { colorFrom: al.hex, colorTo: near.name, exact: near.distance < 0.005 };
        const lead = `투명도가 든 색 ${hit.text}는 ${tok}로 써요.`;
        const leadEn = `Write the color with alpha ${hit.text} as ${tok}.`;
        if (tier === "auto") return { ...base, ...colorMsgEn, how: `${lead} 눈으로는 거의 같아요.`, howEn: `${leadEn} It looks almost the same.`, replacement: o.wrap ? o.wrap(tok) : tok, ...meta };
        if (tier === "suggest") return { ...base, ...colorMsgEn, how: `${lead} 조금 달라 보여요. 확인 뒤 바꿔요.`, howEn: `${leadEn} It looks a little different. Check before changing.`, suggest: true };
      }
    }
    const shadow = Object.keys(P.vars[P.themes[0]] ?? {}).find((n) => SHADOW_TOKEN.test(n));
    const ex = al ? alphaText(al.alpha) : ".5";
    return {
      ...base,
      ...colorMsgEn,
      how: `투명도가 든 색은 토큰 값에 채널 변수(예: --ink-rgb: 16 19 26)를 두고 rgb(var(--ink-rgb) / ${ex})로 써요. ${shadow ? `그림자는 var(${shadow})를 쓰고, ` : ""}장식이면 \`// ds-decor: 사유\` 를 달아요.`,
      howEn: `Put a channel variable in the token file (for example --ink-rgb: 16 19 26) and write rgb(var(--ink-rgb) / ${ex}). ${shadow ? `Use var(${shadow}) for shadows, and ` : ""}add \`// ds-decor: reason\` if it is decoration.`,
    };
  }
  const norm = normHex(hit.text)!;
  const near = nearestToken(hit.text, o.role, o.self ? (n) => n !== o.self : undefined, o.maxDistance);
  if (!near) return { ...base, ...colorMsgEn, how: "쓰임에 맞는 토큰을 골라 `var(--...)` 로 바꿔요.", howEn: "Pick a token that fits the role and replace it with `var(--...)`." };
  const tier = tierOf(norm, near, o.maxDistance);
  const tok = v(near.name);
  // DESIGN.md 머리말이나 tailwind.config 에서만 읽은 토큰은 CSS 변수가 아니라서 var() 로 바꿔 주지 않고 이름만 알려요
  if (P.virtual) {
    const key = near.name.replace(/^--color-/, "");
    return tier !== "far"
      ? { ...base, ...colorMsgEn, how: `${P.virtualSource} 의 ${key}(${near.value}) 가 가까워요. 프로젝트에서 이 색을 쓰는 토큰이나 클래스로 바꿔요.`, howEn: `"${key}" (${near.value}) in ${P.virtualFile} is close. Use the token or class your project maps it to.` }
      : { ...base, ...colorMsgEn, how: `${P.virtualSource} 에 가까운 색이 없어요(가장 가까운 것 ${key} ${near.value}). 토큰에 없는 색이면 ${P.virtualFile} 부터 고쳐요.`, howEn: `No close color in ${P.virtualFile} (nearest "${key}" ${near.value}). If the color is not a token, add it to ${P.virtualFile} first.` };
  }
  if (tier === "far") return { ...base, ...colorMsgEn, how: `가장 가까운 토큰은 ${tok}(${near.value})예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.`, howEn: `The nearest token is ${tok} (${near.value}), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.` };
  if (o.decorative && (!P.custom || o.gradient)) return { ...base, ...colorMsgEn, how: `${tok}(${near.value})로 바꾸거나, 장식이면 \`// ds-decor: 사유\` 를 달아요.`, howEn: `Replace with ${tok} (${near.value}), or add \`// ds-decor: reason\` if it is decoration.`, suggest: true };
  if (tier === "suggest") return { ...base, ...colorMsgEn, how: `가장 가까운 토큰은 ${tok}(${near.value})예요. 조금 달라 보여요. 확인 뒤 바꿔요.`, howEn: `The nearest token is ${tok} (${near.value}). It looks a little different. Check before changing.`, suggest: true };
  return { ...base, ...colorMsgEn, how: `${tok}(${near.value})로 바꿔요. 눈으로는 거의 같아요.`, howEn: `Replace with ${tok} (${near.value}). It looks almost the same.`, replacement: o.wrap ? o.wrap(tok) : tok, colorFrom: norm, colorTo: near.name, exact: near.distance < 0.005 };
}

/** 문장 앞 30자까지만 따와요. 낱말 중간에서는 자르지 않아요 */
export function quoteHead(text: string, max = 30): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const head = t[max] === " " ? cut : cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut;
  return `${head.trimEnd()}…`;
}

// ---------- 글자 크기 ----------

export function sizeMessage(px: number): { message: string; messageEn: string; step: number } | null {
  if (px === 0) return null;
  const rounded = Math.round(px * 100) / 100;
  if (P.scalePx.includes(rounded)) return null;
  const step = nearestStep(rounded, P.scalePx);
  const message = rounded < P.minTextPx ? `글자 크기 ${rounded}px 는 ${P.minTextPx}px 미만이라 읽을 수 없어요` : `글자 크기 ${rounded}px 는 타입 단계(${P.scalePx.join(", ")})에 없어요`;
  const messageEn = rounded < P.minTextPx ? `Font size ${rounded}px is under ${P.minTextPx}px and cannot be read` : `Font size ${rounded}px is not in the type scale (${P.scalePx.join(", ")})`;
  return { message, messageEn, step };
}

/** 글자 크기 단계의 토큰. 앱 토큰 모드에서는 실제로 정의된 것만 말해요 */
function typeTokenFor(step: number): string | undefined {
  const tok = P.typeToken[step];
  if (!tok || !P.custom) return tok;
  const name = tok.match(/^var\((--[\w-]+)\)$/)?.[1];
  return name && P.themes.some((t) => resolveVar(name, t) !== null || P.vars[t]?.[name] !== undefined) ? tok : undefined;
}

export function sizeFinding(px: number, start: number, end: number, form: "css" | "tw" | "plain" | "number"): Finding | null {
  const r = sizeMessage(px);
  if (!r) return null;
  const tok = typeTokenFor(r.step);
  let replacement: string;
  if (form === "css") replacement = tok ?? `${r.step}px`;
  else if (form === "tw") replacement = `text-[${r.step}px]`;
  else if (form === "number") replacement = String(r.step);
  else replacement = `${r.step}px`;
  return { ruleId: "type/scale", start, end, message: r.message, messageEn: r.messageEn, how: `${r.step}px${tok ? `(${tok})` : ""} 로 바꿔요`, howEn: `Replace with ${r.step}px${tok ? ` (${tok})` : ""}`, replacement };
}

export const TW_SIZE_PX: Record<string, number> = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "3xl": 30, "4xl": 36, "5xl": 48, "6xl": 60, "7xl": 72, "8xl": 96, "9xl": 128 };

/** Tailwind 이름 글자 크기의 기본 줄 높이(px) */
export const TW_LINE_PX: Record<string, number> = { xs: 16, sm: 20, base: 24, lg: 28, xl: 28, "2xl": 32, "3xl": 36, "4xl": 40, "5xl": 48, "6xl": 60, "7xl": 72, "8xl": 96, "9xl": 128 };

/** 누르는 요소가 작다는 안내 마지막에 붙는 한 줄: 규칙을 일부 폴더에만 걸거나 끄는 법 */
export const TOUCH_SCOPE_HINT = '이 규칙이 안 맞는 화면이면 ds-lint.config.json 의 ruleScopes 에 {"touch/min-44": ["src/mobile/**"]} 처럼 적용할 폴더만 적어요.';
export const TOUCH_SCOPE_HINT_EN = 'If this rule does not fit a screen, list only the folders it should apply to in ruleScopes of ds-lint.config.json, for example {"touch/min-44": ["src/mobile/**"]}.';

// ---------- 간격 ----------

const SPACE_PREFIX = "p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y";
export const SPACE_PROP = /^(padding|margin)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$|^(gap|row-gap|column-gap)$/;

export function spaceMessage(px: number): { message: string; messageEn: string; step: number } | null {
  const abs = Math.abs(px);
  if (abs % P.spaceStep === 0 || P.spaceAllow.includes(abs)) return null;
  const step = round4(abs);
  return { message: `간격 ${px}px 는 ${P.spaceStep}의 배수가 아니에요`, messageEn: `Spacing ${px}px is not a multiple of ${P.spaceStep}`, step };
}

function twSpace(neg: string, prefix: string, px: number): string {
  const step = round4(Math.abs(px));
  return step % 4 === 0 && step / 4 <= 96 ? `${neg}${prefix}-${step === 0 ? "0" : step / 4}` : `${neg}${prefix}-[${step}px]`;
}

// ---------- Tailwind 클래스 문자열 ----------

const COLOR_PREFIX_ROLE: [RegExp, Role, boolean][] = [
  [/^text$/, "text", true],
  [/^(bg|from|via|to)$/, "bg", false],
  [/^(border|border-[trblxyse]|ring|outline|divide|decoration|stroke)$/, "line", true],
  [/^(fill|accent|caret)$/, "any", false],
];

/** className 문자열을 훑는다. named 가 true 면 `text-xl`, `gap-1.5` 같은 이름 단계도 본다. */
export function classFindings(s: string, named: boolean, maxDistance: number): Finding[] {
  const out: Finding[] = [];

  // 대괄호 값: text-[13px], p-[7px], bg-[#fff], shadow-[0_1px_rgb(0_0_0/0.3)]
  for (const m of s.matchAll(/(?<![\w\]])((?:-)?[a-zA-Z][\w-]*?)-\[([^\]\s]+)\]/g)) {
    const prefix = m[1];
    const inner = m[2];
    const start = m.index!;
    const end = start + m[0].length;
    const num = inner.match(/^(-?\d*\.?\d+)(px|rem)$/);
    if (num) {
      const px = parseFloat(num[1]) * (num[2] === "rem" ? 16 : 1);
      if (prefix === "text") {
        const f = sizeFinding(px, start, end, "tw");
        if (f) out.push(f);
        continue;
      }
      const sp = prefix.replace(/^-/, "");
      if (new RegExp(`^(${SPACE_PREFIX})$`).test(sp)) {
        const r = spaceMessage(px);
        if (r) out.push({ ruleId: "space/scale", start, end, message: r.message.replace("간격", `간격(${m[0]})`), messageEn: r.messageEn.replace("Spacing", `Spacing (${m[0]})`), how: `${r.step}px 로 바꿔요`, howEn: `Replace with ${r.step}px`, replacement: twSpace(prefix.startsWith("-") ? "-" : "", sp, px) });
      }
      continue;
    }
    const lits = colorLiterals(inner);
    if (lits.length === 0) continue;
    const role = COLOR_PREFIX_ROLE.find(([re]) => re.test(prefix.replace(/^-/, "")));
    const gradient = /gradient\(/.test(inner);
    const shadowLike = /^shadow|^drop-shadow|^inset-shadow/.test(prefix) || /^\d/.test(inner) || /_/.test(inner);
    const whole = lits.length === 1 && lits[0].start === 0 && lits[0].end === inner.length;
    for (const hit of lits) {
      const abs = { start: start + prefix.length + 2 + hit.start, end: start + prefix.length + 2 + hit.end };
      const f = colorFinding(hit, { role: role?.[1] ?? "any", maxDistance, wholeValue: whole, decorative: gradient || shadowLike, gradient });
      f.start = abs.start;
      f.end = abs.end;
      if (f.replacement !== undefined) {
        if (whole && role) {
          // 대괄호 값 전체를 바꾼다: text-[#fff] -> text-[color:var(--x)]
          f.start = start;
          f.end = end;
          f.replacement = `${prefix}-[${role[2] ? "color:" : ""}${f.replacement}]`;
        } else {
          delete f.replacement;
          delete f.colorFrom;
          delete f.colorTo;
          f.suggest = true;
        }
      }
      out.push(f);
    }
  }

  if (!named) return out;

  // 이름 단계: text-xl, text-5xl
  for (const m of s.matchAll(/(?<![\w\]-])text-(xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/g)) {
    const f = sizeFinding(TW_SIZE_PX[m[1]], m.index!, m.index! + m[0].length, "tw");
    if (f) out.push(f);
  }
  // 반 칸 간격: gap-1.5, p-2.5
  for (const m of s.matchAll(new RegExp(`(?<![\\w\\]-])(-?)(${SPACE_PREFIX})-(\\d+\\.5)(?![\\w.\\[-])`, "g"))) {
    const px = parseFloat(m[3]) * 4;
    const r = spaceMessage(px);
    if (r) out.push({ ruleId: "space/scale", start: m.index!, end: m.index! + m[0].length, message: `간격 ${m[0]}(${px}px)는 4의 배수가 아니에요`, messageEn: `Spacing ${m[0]} (${px}px) is not a multiple of 4`, how: `${r.step}px 로 바꿔요`, howEn: `Replace with ${r.step}px`, replacement: twSpace(m[1], m[2], px) });
  }
  return out;
}

// ---------- CSS 값 안의 간격 ----------

/** 값의 최상위(괄호 밖)에서 px, rem 수를 찾는다 */
export function topLevelLengths(value: string): { start: number; end: number; px: number }[] {
  const out: { start: number; end: number; px: number }[] = [];
  let depth = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (depth === 0 && /[-\d.]/.test(ch) && !/[\w.]/.test(value[i - 1] ?? " ")) {
      const m = value.slice(i).match(/^(-?\d*\.?\d+)(px|rem)(?![\w%])/);
      if (m) {
        out.push({ start: i, end: i + m[0].length, px: parseFloat(m[1]) * (m[2] === "rem" ? 16 : 1) });
        i += m[0].length - 1;
      }
    }
  }
  return out;
}

export function spaceFindingsInValue(value: string): Finding[] {
  const out: Finding[] = [];
  for (const len of topLevelLengths(value)) {
    const r = spaceMessage(len.px);
    if (r) out.push({ ruleId: "space/scale", start: len.start, end: len.end, message: r.message, messageEn: r.messageEn, how: `${len.px < 0 ? "-" : ""}${r.step}px 로 바꿔요`, howEn: `Replace with ${len.px < 0 ? "-" : ""}${r.step}px`, replacement: `${len.px < 0 ? "-" : ""}${r.step}px` });
  }
  return out;
}

// ---------- 문구 ----------

const HANGUL = /[가-힣]/;
export const hasHangul = (s: string) => HANGUL.test(s);

/** 버튼 글자. 「~하기」 */
export function buttonNounFinding(text: string): Finding | null {
  const m = text.match(/[가-힣]+/g);
  if (!m) return null;
  const trimmed = text.trim();
  if (!/^[가-힣]{2,}하기$/.test(trimmed) && trimmed !== "다음으로") return null;
  const at = text.indexOf(trimmed);
  const noun = BUTTON_NOUN[trimmed];
  const base = { ruleId: "copy/button-noun", start: at, end: at + trimmed.length, message: `버튼 문구 「${trimmed}」가 「~하기」 꼴이에요`, messageEn: `Button label "${trimmed}" uses the "-hagi" form` };
  if (noun) return { ...base, how: `「${noun}」으로 바꿔요`, howEn: `Replace with "${noun}"`, replacement: noun };
  return { ...base, how: `동작을 명사로 줄여요. 예: 「${trimmed.replace(/하기$/, "")}」`, howEn: `Shorten the action to a noun, for example "${trimmed.replace(/하기$/, "")}"` };
}

/** 설명 문장이 해요체가 아닌지 */
export function haeyoFindings(text: string): Finding[] {
  if (!HANGUL.test(text)) return [];
  const out: Finding[] = [];
  for (const m of text.matchAll(/[^.!?\n]+[.!?]?/g)) {
    const piece = m[0].trimEnd();
    if (piece.length < 4) continue;
    const bad = /(합니다|됩니다|입니다|습니다|했습니다)[.!]?$/.test(piece) || /[가-힣](한다|된다|이다|했다|있다|없다|된다)\.$/.test(piece);
    if (!bad) continue;
    const hint = HAEYO_HINT.find(([re]) => re.test(piece))?.[1] ?? "~해요, ~예요 로 끝내요";
    const lead = m[0].length - m[0].trimStart().length;
    out.push({ ruleId: "copy/haeyo", start: m.index! + lead, end: m.index! + m[0].trimEnd().length, message: `설명 문장 「${quoteHead(piece)}」이 해요체가 아니에요`, messageEn: `The sentence ending "${quoteHead(piece)}" is not in the haeyo style`, how: hint, howEn: "End it with a haeyo ending (-haeyo, -yeyo)" });
  }
  return out;
}

/** 설명 문장이 합쇼체가 아닌지 (해요체로 끝나는 문장을 찾는다) */
export function hapsyoFindings(text: string): Finding[] {
  if (!HANGUL.test(text)) return [];
  const out: Finding[] = [];
  for (const m of text.matchAll(/[^.!?\n]+[.!?]?/g)) {
    const piece = m[0].trimEnd();
    if (piece.length < 4) continue;
    if (!/(어요|아요|해요|에요|예요|세요|네요|군요|래요|돼요|워요|려요|까요|지요|죠)[.!?]?$/.test(piece)) continue;
    const hint = HAPSYO_HINT.find(([re]) => re.test(piece))?.[1] ?? "~합니다, ~입니다 로 끝내요";
    const lead = m[0].length - m[0].trimStart().length;
    out.push({ ruleId: "copy/hapsyo", start: m.index! + lead, end: m.index! + m[0].trimEnd().length, message: `설명 문장 「${quoteHead(piece)}」이 합쇼체가 아니에요`, messageEn: `The sentence ending "${quoteHead(piece)}" is not in the hapsyo style`, how: hint, howEn: "End it with a hapsyo ending (-hamnida, -imnida)" });
  }
  return out;
}

export const EM_DASH = String.fromCharCode(0x2014);

/** 긴 줄표 한 건의 수정: 앞뒤 공백까지 한 번에 쉼표로 */
export function emDashEdit(text: string, idx: number): { start: number; end: number; text: string } {
  let a = idx;
  let b = idx + 1;
  const spaced = text[idx - 1] === " " && text[idx + 1] === " ";
  if (spaced) {
    a = idx - 1;
    return { start: a, end: b, text: "," };
  }
  return { start: a, end: b, text: "-" };
}

export { isHex };
