// M6 Figma 연결. 다이얼을 Figma 변수로 내보내고, Figma 변수를 읽어 다이얼로 되돌린다.
// Figma 쪽 실행은 Figma MCP 의 use_figma(Plugin API)로 한다. 여기서는 명세와 실행할 스크립트만 만든다.
import { ACCENT_STEPS, MOTION_META, NEUTRALS, NEUTRAL_STEPS, NUMBER_STEPS, PAIRINGS, SPACE_SCALE, TYPE_STEPS, accentScale, buildTokens, dialsToQuery, hueOf, neutralScale, type Density, type Dials, type Motion, type Pairing } from "./engine.ts";

export const FIGMA_PRIMITIVE = "Fettle 원시";
export const FIGMA_SEMANTIC = "Fettle 시맨틱";
export const FIGMA_MODES = { light: "밝게", dark: "어둡게" } as const;

export type FigmaValue = string | number | { alias: string };
export type FigmaVar = { name: string; type: "COLOR" | "FLOAT" | "STRING"; scopes: string[]; css: string; values: Record<string, FigmaValue> };
export type FigmaCollection = { name: string; modes: string[]; vars: FigmaVar[] };
export type FigmaSpec = { version: 1; query: string; collections: FigmaCollection[] };

const px = (v: string) => Number.parseFloat(v);
// Figma 글꼴 변수에는 실제 글꼴 이름이 들어가야 해요. 라틴 글꼴을 적고, 한글은 Figma 가 Pretendard 로 받쳐요
export const FIGMA_FONT: Record<Pairing, string> = { pretendard: "Pretendard", geist: "Geist", manrope: "Manrope" };

// 시맨틱 변수: Figma 이름, CSS 변수, 쓰는 자리
const SEMANTIC: [string, string, string[]][] = [
  ...["canvas", "raised", "sunken", "inverse"].map((k): [string, string, string[]] => [`surface/${k}`, `--surface-${k}`, ["FRAME_FILL", "SHAPE_FILL"]]),
  ...["default", "muted", "subtle", "inverse"].map((k): [string, string, string[]] => [`text/${k}`, `--text-${k}`, ["TEXT_FILL"]]),
  ...["default", "strong"].map((k): [string, string, string[]] => [`line/${k}`, `--line-${k}`, ["STROKE_COLOR"]]),
  ...["default", "on", "text", "soft"].map((k): [string, string, string[]] => [`accent/${k}`, `--accent-${k}`, ["ALL_FILLS", "STROKE_COLOR"]]),
  ...["up", "down", "up-text", "down-text"].map((k): [string, string, string[]] => [`trend/${k}`, `--trend-${k}`, ["ALL_FILLS", "STROKE_COLOR"]]),
  ...["positive", "negative", "warning"].map((k): [string, string, string[]] => [`status/${k}`, `--status-${k}`, ["ALL_FILLS", "STROKE_COLOR"]]),
  ...[1, 2, 3, 4, 5, 6].map((i): [string, string, string[]] => [`series/${i}`, `--series-${i}`, ["ALL_FILLS", "STROKE_COLOR"]]),
];

/** 지금 다이얼을 Figma 변수 명세로 */
export function toFigmaSpec(d: Dials): FigmaSpec {
  const light = buildTokens({ ...d, theme: "light" });
  const dark = buildTokens({ ...d, theme: "dark" });
  const v = light.vars;
  const one = (x: FigmaValue) => ({ [FIGMA_MODES.light]: x });

  // 색 램프는 밝기와 상관없이 같다. 그래서 시맨틱 두 모드가 같은 원시 색을 가리킬 수 있다
  const prim: FigmaVar[] = [
    ...ACCENT_STEPS.map((s, i): FigmaVar => ({ name: `color/accent/${s}`, type: "COLOR", scopes: [], css: `--accent-${s}`, values: one(light.accent[i]) })),
    ...NEUTRAL_STEPS.map((s, i): FigmaVar => ({ name: `color/neutral/${s}`, type: "COLOR", scopes: [], css: `--neutral-${s}`, values: one(light.neutral[i]) })),
    ...SPACE_SCALE.map((_, i): FigmaVar => ({ name: `space/${i + 1}`, type: "FLOAT", scopes: ["GAP"], css: `--space-${i + 1}`, values: one(px(v[`--space-${i + 1}`])) })),
    ...["1", "2", "3", "4"].map((k): FigmaVar => ({ name: `radius/${k}`, type: "FLOAT", scopes: ["CORNER_RADIUS"], css: `--radius-${k}`, values: one(px(v[`--radius-${k}`])) })),
    ...TYPE_STEPS.map((s): FigmaVar => ({ name: `font-size/${s.name}`, type: "FLOAT", scopes: ["FONT_SIZE"], css: `--text-${s.name}`, values: one(px(v[`--text-${s.name}`])) })),
    ...NUMBER_STEPS.map((s): FigmaVar => ({ name: `number/${s.name}`, type: "FLOAT", scopes: ["FONT_SIZE"], css: `--number-${s.name}`, values: one(px(v[`--number-${s.name}`])) })),
    { name: "font/body", type: "STRING", scopes: ["FONT_FAMILY"], css: "--font-body", values: one(FIGMA_FONT[d.pairing]) },
    ...["1", "2", "3"].map((k): FigmaVar => ({ name: `motion/duration-${k}`, type: "FLOAT", scopes: [], css: `--duration-${k}`, values: one(px(v[`--duration-${k}`])) })),
  ];

  const ref = (hex: string): FigmaValue => {
    const a = light.accent.indexOf(hex);
    if (a >= 0) return { alias: `color/accent/${ACCENT_STEPS[a]}` };
    const n = light.neutral.indexOf(hex);
    if (n >= 0) return { alias: `color/neutral/${NEUTRAL_STEPS[n]}` };
    return hex;
  };
  const sem: FigmaVar[] = SEMANTIC.map(([name, css, scopes]) => ({
    name,
    type: "COLOR",
    scopes,
    css,
    values: { [FIGMA_MODES.light]: ref(light.vars[css]), [FIGMA_MODES.dark]: ref(dark.vars[css]) },
  }));

  return {
    version: 1,
    query: dialsToQuery(d),
    collections: [
      { name: FIGMA_PRIMITIVE, modes: [FIGMA_MODES.light], vars: prim },
      { name: FIGMA_SEMANTIC, modes: [FIGMA_MODES.light, FIGMA_MODES.dark], vars: sem },
    ],
  };
}

/** 명세를 한 모드의 「이름 → 값」으로 편다. 별칭은 끝까지 따라간다. 시험과 받기 확인에 쓴다 */
export function flattenSpec(spec: FigmaSpec, mode: string = FIGMA_MODES.light): Record<string, string | number> {
  const byName = new Map(spec.collections.flatMap((c) => c.vars.map((v) => [v.name, { v, c }] as const)));
  const resolve = (name: string, depth = 0): string | number => {
    const hit = byName.get(name);
    if (!hit || depth > 8) throw new Error(`없는 변수: ${name}`);
    const m = hit.c.modes.includes(mode) ? mode : hit.c.modes[0];
    const val = hit.v.values[m];
    return typeof val === "object" ? resolve(val.alias, depth + 1) : val;
  };
  return Object.fromEntries([...byName.keys()].map((n) => [n, resolve(n)]));
}

const closest = <T,>(items: readonly T[], score: (t: T) => number): T => items.reduce((a, b) => (score(b) < score(a) ? b : a));
const hexDist = (a: string, b: string) => {
  const n = (h: string) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a.toLowerCase()), n(b.toLowerCase())];
  return x.reduce((s, c, i) => s + Math.abs(c - y[i]), 0);
};

/**
 * Figma 에서 읽은 값(밝게 모드, 별칭을 푼 값)으로 다이얼을 되살린다.
 * 바탕, 등락색, 둘째 색, 테마는 Figma 변수에 없으니 base 를 그대로 둔다.
 */
export function dialsFromFigma(values: Record<string, string | number>, base: Dials): Dials {
  const str = (k: string) => String(values[k] ?? "");
  const num = (k: string) => Number(values[k]);
  const out: Dials = { ...base };

  // 색상각: 500 단계에서 짐작하고, 램프 전체가 맞는 각을 근처에서 찾는다
  const a500 = str("color/accent/500");
  if (a500) {
    const guess = hueOf(a500);
    const want = ACCENT_STEPS.map((s) => str(`color/accent/${s}`).toLowerCase());
    let best = guess;
    let bestScore = Infinity;
    for (let dh = -4; dh <= 4; dh++) {
      const h = (guess + dh + 360) % 360;
      const ramp = accentScale(h);
      const score = ramp.reduce((s, hex, i) => s + hexDist(hex, want[i] || hex), 0);
      if (score < bestScore) [best, bestScore] = [h, score];
    }
    out.hue = best;
  }
  const n500 = str("color/neutral/500");
  if (n500) out.neutral = closest(NEUTRALS, (t) => hexDist(neutralScale(t)[NEUTRAL_STEPS.indexOf(500)], n500));
  if (values["radius/2"] !== undefined) out.radius = Math.round(num("radius/2"));
  if (values["number/md"] !== undefined) out.scale = Math.round((num("number/md") / NUMBER_STEPS[1].px) * 100);
  if (values["space/4"] !== undefined) {
    const mult: Record<Density, number> = { compact: 0.875, regular: 1, airy: 1.125 };
    out.density = closest(Object.keys(mult) as Density[], (k) => Math.abs(mult[k] * SPACE_SCALE[3] - num("space/4")));
  }
  const font = str("font/body").toLowerCase();
  if (font) out.pairing = PAIRINGS.find((p) => font.startsWith(FIGMA_FONT[p].toLowerCase())) ?? out.pairing;
  if (values["motion/duration-2"] !== undefined) out.motion = closest(Object.keys(MOTION_META) as Motion[], (k) => Math.abs(MOTION_META[k].d2 - num("motion/duration-2")));

  // 브랜드 색: 램프에서 나온 값이면 비우고, 아니면 그 색을 쓴다
  const accent = str("accent/default").toLowerCase();
  if (accent) {
    const fromRamp = buildTokens({ ...out, primary: null, theme: "light" }).vars["--accent-default"].toLowerCase();
    out.primary = accent === fromRamp ? null : accent;
  }
  return out;
}

// ---------- Figma 안에서 돌릴 스크립트 (use_figma) ----------

/** 명세를 Figma 변수로 넣는 스크립트. 이름이 같으면 고쳐 쓰고, 없으면 만든다. 여러 번 돌려도 된다 */
export function figmaPushScript(spec: FigmaSpec): string {
  return `const spec = ${JSON.stringify(spec)};
const hex = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const existing = await figma.variables.getLocalVariableCollectionsAsync();
const all = await figma.variables.getLocalVariablesAsync();
const byName = new Map();
const later = [];
const report = { collections: [], created: 0, updated: 0, splitModes: [] };
const upsert = (col, v) => {
  let variable = all.find((x) => x.name === v.name && x.variableCollectionId === col.id);
  if (!variable) { variable = figma.variables.createVariable(v.name, col, v.type); report.created++; } else report.updated++;
  variable.scopes = v.scopes;
  variable.setVariableCodeSyntax("WEB", "var(" + v.css + ")");
  return variable;
};
const collection = (name) => existing.find((x) => x.name === name) ?? figma.variables.createVariableCollection(name);
for (const c of spec.collections) {
  const col = collection(c.name);
  col.renameMode(col.modes[0].modeId, c.modes[0]);
  const modeIds = { [c.modes[0]]: col.modes[0].modeId };
  for (const name of c.modes.slice(1)) {
    let m = col.modes.find((x) => x.name === name);
    if (!m) { try { col.addMode(name); m = col.modes.find((x) => x.name === name); } catch (e) { m = null; } }
    if (m) { modeIds[name] = m.modeId; continue; }
    // 무료 플랜은 컬렉션마다 모드가 하나라서, 남은 모드는 「컬렉션 이름 + 모드 이름」 컬렉션으로 따로 둔다
    const side = collection(c.name + " " + name);
    side.renameMode(side.modes[0].modeId, name);
    for (const v of c.vars) later.push({ variable: upsert(side, v), v, mode: name, modeId: side.modes[0].modeId });
    report.splitModes.push(side.name);
    report.collections.push({ id: side.id, name: side.name, modes: [name], vars: c.vars.length });
  }
  for (const v of c.vars) {
    const variable = upsert(col, v);
    byName.set(v.name, variable);
    for (const [mode, modeId] of Object.entries(modeIds)) later.push({ variable, v, mode, modeId });
  }
  report.collections.push({ id: col.id, name: c.name, modes: col.modes.map((m) => m.name), vars: c.vars.length });
}
for (const { variable, v, mode, modeId } of later) {
  const val = v.values[mode];
  if (val === undefined) continue;
  if (typeof val === "object") variable.setValueForMode(modeId, figma.variables.createVariableAlias(byName.get(val.alias)));
  else variable.setValueForMode(modeId, v.type === "COLOR" ? hex(val) : val);
}
return report;`;
}

/** Fettle 변수를 읽어 오는 스크립트. 모드 이름을 주면 그 모드, 별칭은 끝까지 풀어 돌려준다 */
export const figmaPullScript = (mode: string = FIGMA_MODES.light) => `const names = ${JSON.stringify([FIGMA_PRIMITIVE, FIGMA_SEMANTIC])};
const want = ${JSON.stringify(mode)};
const cols = (await figma.variables.getLocalVariableCollectionsAsync()).filter((c) => names.includes(c.name));
const two = (x) => Math.round(x * 255).toString(16).padStart(2, "0");
const toHex = (c) => "#" + two(c.r) + two(c.g) + two(c.b);
const colById = new Map(cols.map((c) => [c.id, c]));
const modeFor = (c) => (c.modes.find((m) => m.name === want) ?? c.modes[0]).modeId;
const read = async (variable, depth) => {
  const col = colById.get(variable.variableCollectionId);
  const val = variable.valuesByMode[col ? modeFor(col) : Object.keys(variable.valuesByMode)[0]];
  if (val && typeof val === "object" && val.type === "VARIABLE_ALIAS") {
    if (depth > 8) return null;
    const next = await figma.variables.getVariableByIdAsync(val.id);
    return next ? read(next, depth + 1) : null;
  }
  return variable.resolvedType === "COLOR" ? toHex(val) : val;
};
const values = {};
for (const c of cols) for (const id of c.variableIds) {
  const variable = await figma.variables.getVariableByIdAsync(id);
  if (variable) values[variable.name] = await read(variable, 0);
}
return { collections: cols.map((c) => c.name), count: Object.keys(values).length, values };`;

/**
 * 공통 컴포넌트(버튼 4종 × 2크기, 배지, 카드, 입력칸, 목록 줄, 위젯 틀)를 Fettle 변수에 묶은 Figma 컴포넌트로 만든다.
 * 색, 모서리, 간격, 글자 크기가 모두 변수라서 다이얼을 바꿔 변수만 다시 넣으면 컴포넌트도 따라 바뀐다.
 * 이미 있으면 지우고 다시 만든다(이름 「Fettle 컴포넌트」 섹션).
 */
export const figmaComponentsScript = (controlHeight = 48) => `const H = ${controlHeight};
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const ids = new Set(cols.filter((c) => c.name === ${JSON.stringify(FIGMA_PRIMITIVE)} || c.name === ${JSON.stringify(FIGMA_SEMANTIC)}).map((c) => c.id));
const vars = (await figma.variables.getLocalVariablesAsync()).filter((v) => ids.has(v.variableCollectionId));
const V = (n) => { const v = vars.find((x) => x.name === n); if (!v) throw new Error("변수 없음: " + n); return v; };
const paint = (n) => figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", V(n));
const fonts = await figma.listAvailableFontsAsync();
const has = (f, s) => fonts.some((x) => x.fontName.family === f && x.fontName.style === s);
const FAM = ["Pretendard", "Noto Sans KR", "Inter"].find((f) => has(f, "Bold") && has(f, "Regular") && (has(f, "SemiBold") || has(f, "Semi Bold") || has(f, "Medium")));
const SEMI = has(FAM, "SemiBold") ? "SemiBold" : has(FAM, "Semi Bold") ? "Semi Bold" : "Medium";
for (const s of ["Regular", SEMI, "Bold"]) await figma.loadFontAsync({ family: FAM, style: s });
const radius = (n, name) => { for (const k of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]) n.setBoundVariable(k, V(name)); };
const pad = (n, x, y) => { if (x) { n.setBoundVariable("paddingLeft", V(x)); n.setBoundVariable("paddingRight", V(x)); } if (y) { n.setBoundVariable("paddingTop", V(y)); n.setBoundVariable("paddingBottom", V(y)); } };
const text = (s, style, size, color) => { const t = figma.createText(); t.fontName = { family: FAM, style }; t.characters = s; t.setBoundVariable("fontSize", V(size)); t.fills = [paint(color)]; return t; };
const label = (comp, node, name, value) => { const key = comp.addComponentProperty(name, "TEXT", value); node.componentPropertyReferences = { characters: key }; };

for (const old of figma.currentPage.query('SECTION[name="Fettle 컴포넌트"]').toArray()) old.remove();
const right = figma.currentPage.children.reduce((e, n) => Math.max(e, n.x + n.width), 0);
const section = figma.createSection();
section.name = "Fettle 컴포넌트";
section.x = right + 120; section.y = 0;
section.fills = [paint("surface/canvas")];
const made = [];
const place = (node, x, y) => { section.appendChild(node); node.x = x; node.y = y; made.push(node.id); };

// 버튼: 4종 × 2크기
const buttons = [];
for (const size of ["md", "lg"]) for (const variant of ["primary", "secondary", "weak", "danger"]) {
  const c = figma.createComponent();
  c.name = "variant=" + variant + ", size=" + size;
  c.layoutMode = "HORIZONTAL"; c.primaryAxisAlignItems = "CENTER"; c.counterAxisAlignItems = "CENTER";
  c.resize(120, size === "lg" ? H + 8 : H);
  c.primaryAxisSizingMode = "AUTO"; c.counterAxisSizingMode = "FIXED";
  c.setBoundVariable("itemSpacing", V("space/2")); pad(c, "space/5");
  radius(c, "radius/2");
  const fg = variant === "primary" ? "accent/on" : variant === "weak" ? "accent/text" : variant === "danger" ? "status/negative" : "text/default";
  c.fills = variant === "primary" ? [paint("accent/default")] : variant === "weak" ? [paint("accent/soft")] : [];
  if (variant === "secondary" || variant === "danger") { c.strokes = [paint(variant === "danger" ? "status/negative" : "line/strong")]; c.strokeWeight = 1; }
  const t = text("보내기", SEMI, size === "lg" ? "font-size/lg" : "font-size/base", fg);
  c.appendChild(t); label(c, t, "라벨", "보내기");
  buttons.push(c);
}
const buttonSet = figma.combineAsVariants(buttons, section);
buttonSet.name = "Button";
buttonSet.layoutMode = "HORIZONTAL"; buttonSet.layoutWrap = "WRAP"; buttonSet.itemSpacing = 16; buttonSet.counterAxisSpacing = 16;
buttonSet.paddingLeft = buttonSet.paddingRight = buttonSet.paddingTop = buttonSet.paddingBottom = 24;
buttonSet.resize(640, 100); buttonSet.primaryAxisSizingMode = "FIXED"; buttonSet.counterAxisSizingMode = "AUTO";
buttonSet.x = 40; buttonSet.y = 80; made.push(buttonSet.id);

// 배지
const badge = figma.createComponent(); badge.name = "Badge";
badge.layoutMode = "HORIZONTAL"; badge.primaryAxisSizingMode = "AUTO"; badge.counterAxisSizingMode = "AUTO";
badge.paddingLeft = badge.paddingRight = 10; badge.paddingTop = badge.paddingBottom = 4; badge.cornerRadius = 999;
badge.fills = [paint("accent/soft")];
const bt = text("실시간", SEMI, "font-size/xs", "accent/text"); badge.appendChild(bt); label(badge, bt, "라벨", "실시간");
place(badge, 720, 104);

// 입력칸
const field = figma.createComponent(); field.name = "TextField";
field.layoutMode = "HORIZONTAL"; field.counterAxisAlignItems = "CENTER"; field.primaryAxisSizingMode = "FIXED"; field.counterAxisSizingMode = "FIXED";
field.resize(320, H); pad(field, "space/4"); radius(field, "radius/2");
field.fills = [paint("surface/raised")]; field.strokes = [paint("line/strong")]; field.strokeWeight = 1;
const ft = text("받는 분 이름", "Regular", "font-size/base", "text/subtle"); field.appendChild(ft); label(field, ft, "안내 문구", "받는 분 이름");
place(field, 720, 160);

// 카드
const card = figma.createComponent(); card.name = "Card";
card.layoutMode = "VERTICAL"; card.resize(320, 100); card.primaryAxisSizingMode = "AUTO"; card.counterAxisSizingMode = "FIXED";
card.setBoundVariable("itemSpacing", V("space/2")); pad(card, "space/4", "space/4"); radius(card, "radius/4");
card.fills = [paint("surface/raised")]; card.strokes = [paint("line/default")]; card.strokeWeight = 1;
const ct = text("이번 달 쓴 돈", "Regular", "font-size/sm", "text/muted"); card.appendChild(ct); label(card, ct, "제목", "이번 달 쓴 돈");
const cv = text("903,700원", "Bold", "number/md", "text/default"); card.appendChild(cv); label(card, cv, "값", "903,700원");
place(card, 40, 360);

// 목록 줄
const row = figma.createComponent(); row.name = "ListRow";
row.layoutMode = "HORIZONTAL"; row.counterAxisAlignItems = "CENTER";
row.resize(360, 64); row.primaryAxisSizingMode = "FIXED"; row.counterAxisSizingMode = "AUTO"; row.setBoundVariable("itemSpacing", V("space/3")); pad(row, "space/3", "space/3"); radius(row, "radius/2"); row.fills = [];
const lead = figma.createFrame(); lead.name = "lead"; lead.resize(40, 40); lead.cornerRadius = 999; lead.fills = [paint("accent/soft")];
lead.layoutMode = "HORIZONTAL"; lead.primaryAxisAlignItems = "CENTER"; lead.counterAxisAlignItems = "CENTER";
lead.primaryAxisSizingMode = "FIXED"; lead.counterAxisSizingMode = "FIXED"; lead.resize(40, 40);
lead.appendChild(text("지", "Bold", "font-size/base", "accent/text")); row.appendChild(lead);
const body = figma.createFrame(); body.name = "body"; body.layoutMode = "VERTICAL"; body.fills = []; body.itemSpacing = 4; row.appendChild(body);
body.layoutSizingHorizontal = "FILL"; body.layoutSizingVertical = "HUG";
const rt = text("지유", SEMI, "font-size/base", "text/default"); body.appendChild(rt); label(row, rt, "제목", "지유");
const rs = text("최근 3번 보냄", "Regular", "font-size/sm", "text/muted"); body.appendChild(rs); label(row, rs, "설명", "최근 3번 보냄");
const rtr = text("50,000원", SEMI, "font-size/base", "text/default"); row.appendChild(rtr); label(row, rtr, "오른쪽", "50,000원");
place(row, 400, 360);

// 위젯 틀(머리 붙은 카드)
const tile = figma.createComponent(); tile.name = "Widget";
tile.layoutMode = "VERTICAL"; tile.primaryAxisSizingMode = "FIXED"; tile.counterAxisSizingMode = "FIXED"; tile.resize(360, 240);
tile.paddingLeft = tile.paddingRight = tile.paddingTop = tile.paddingBottom = 6; tile.cornerRadius = 18;
tile.fills = [paint("surface/sunken")]; tile.strokes = [paint("line/default")]; tile.strokeWeight = 1;
const head = figma.createFrame(); head.name = "head"; head.layoutMode = "HORIZONTAL"; head.counterAxisAlignItems = "CENTER"; head.fills = [];
head.paddingLeft = 10; head.paddingRight = 8; head.itemSpacing = 10; tile.appendChild(head); head.layoutSizingHorizontal = "FILL"; head.resize(head.width, 52); head.layoutSizingVertical = "FIXED";
const ht = text("체크카드", SEMI, "font-size/base", "text/default"); head.appendChild(ht); label(tile, ht, "제목", "체크카드");
const hm = text("끝자리 4821", "Regular", "font-size/sm", "text/muted"); head.appendChild(hm); label(tile, hm, "부제", "끝자리 4821");
const well = figma.createFrame(); well.name = "well"; well.layoutMode = "VERTICAL"; well.cornerRadius = 14; well.fills = [paint("surface/raised")];
well.strokes = [paint("line/default")]; well.strokeWeight = 1; well.paddingLeft = well.paddingRight = 16; well.paddingTop = well.paddingBottom = 14;
tile.appendChild(well); well.layoutSizingHorizontal = "FILL"; well.layoutSizingVertical = "FILL";
place(tile, 800, 360);

const title = figma.createText(); title.fontName = { family: FAM, style: "Bold" }; title.characters = "Fettle 컴포넌트"; title.fontSize = 24; title.fills = [paint("text/default")];
place(title, 40, 24);
section.resizeWithoutConstraints(1220, 680);
await section.screenshot({ scale: 1 });
return { sectionId: section.id, font: FAM, createdNodeIds: made, components: ["Button(8)", "Badge", "TextField", "Card", "ListRow", "Widget"] };`;

/**
 * 컴포넌트 탭의 자주 쓰는 것 19종을 Fettle 변수에 묶은 Figma 컴포넌트로 더한다(「Fettle 컴포넌트 · 추가」 섹션).
 * 버튼은 첫 묶음(「Fettle 컴포넌트」)의 Button 인스턴스를 쓰므로 그 섹션이 먼저 있어야 한다.
 * 이미 있으면 이 섹션만 지우고 다시 만든다. 첫 묶음과 그 인스턴스는 건드리지 않는다.
 */
export const figmaComponentsExtraScript = (controlHeight = 48) => `const H = ${controlHeight};
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const ids = new Set(cols.filter((c) => c.name === ${JSON.stringify(FIGMA_PRIMITIVE)} || c.name === ${JSON.stringify(FIGMA_SEMANTIC)}).map((c) => c.id));
const vars = (await figma.variables.getLocalVariablesAsync()).filter((v) => ids.has(v.variableCollectionId));
const V = (n) => { const v = vars.find((x) => x.name === n); if (!v) throw new Error("변수 없음: " + n); return v; };
const paint = (n, opacity) => { const p = figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", V(n)); return opacity == null ? p : { ...p, opacity }; };
const fonts = await figma.listAvailableFontsAsync();
const has = (f, s) => fonts.some((x) => x.fontName.family === f && x.fontName.style === s);
const FAM = ["Pretendard", "Noto Sans KR", "Inter"].find((f) => has(f, "Bold") && has(f, "Regular") && (has(f, "SemiBold") || has(f, "Semi Bold") || has(f, "Medium")));
const SEMI = has(FAM, "SemiBold") ? "SemiBold" : has(FAM, "Semi Bold") ? "Semi Bold" : "Medium";
for (const s of ["Regular", SEMI, "Bold"]) await figma.loadFontAsync({ family: FAM, style: s });
const radius = (n, name) => { for (const k of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]) n.setBoundVariable(k, V(name)); };
const pad = (n, x, y) => { if (x) { n.setBoundVariable("paddingLeft", V(x)); n.setBoundVariable("paddingRight", V(x)); } if (y) { n.setBoundVariable("paddingTop", V(y)); n.setBoundVariable("paddingBottom", V(y)); } };
const gap = (n, v) => n.setBoundVariable("itemSpacing", V(v));
const text = (s, style, size, color) => { const t = figma.createText(); t.fontName = { family: FAM, style }; t.characters = s; t.setBoundVariable("fontSize", V(size)); t.fills = [paint(color)]; return t; };
const label = (comp, node, name, value) => { const key = comp.addComponentProperty(name, "TEXT", value); node.componentPropertyReferences = { characters: key }; };
const row = (name) => { const f = figma.createAutoLayout("HORIZONTAL"); f.name = name; f.fills = []; f.counterAxisAlignItems = "CENTER"; return f; };
const col = (name) => { const f = figma.createAutoLayout("VERTICAL"); f.name = name; f.fills = []; return f; };
const wrap = (parent, t) => { parent.appendChild(t); t.layoutSizingHorizontal = "FILL"; t.textAutoResize = "HEIGHT"; return t; };
const ICON = { check: "M 3.5 8.5 L 6.5 11.5 L 12.5 4.5", x: "M 4.5 4.5 L 11.5 11.5 M 11.5 4.5 L 4.5 11.5", down: "M 4 6 L 8 10 L 12 6", left: "M 10 4 L 6 8 L 10 12", right: "M 6 4 L 10 8 L 6 12", search: "M 7 2.5 C 9.5 2.5 11.5 4.5 11.5 7 C 11.5 9.5 9.5 11.5 7 11.5 C 4.5 11.5 2.5 9.5 2.5 7 C 2.5 4.5 4.5 2.5 7 2.5 Z M 10.5 10.5 L 13.5 13.5" };
const icon = (kind, color, size = 16) => {
  const box = figma.createFrame(); box.name = "icon/" + kind; box.resize(16, 16); box.fills = []; box.clipsContent = false;
  const v = figma.createVector(); v.vectorPaths = [{ windingRule: "NONE", data: ICON[kind] }]; v.fills = []; v.strokes = [paint(color)]; v.strokeWeight = 1.75; v.strokeCap = "ROUND"; v.strokeJoin = "ROUND";
  box.appendChild(v); v.x = Math.min(...[...ICON[kind].matchAll(/([0-9.]+) ([0-9.]+)/g)].map((m) => +m[1])); v.y = Math.min(...[...ICON[kind].matchAll(/([0-9.]+) ([0-9.]+)/g)].map((m) => +m[2]));
  if (size !== 16) box.rescale(size / 16);
  return box;
};
const dot = (d, color) => { const e = figma.createEllipse(); e.resize(d, d); e.fills = [paint(color)]; return e; };
const comp = (name, dir = "HORIZONTAL") => { const c = figma.createComponent(); c.name = name; c.layoutMode = dir; c.primaryAxisSizingMode = "AUTO"; c.counterAxisSizingMode = "AUTO"; c.fills = []; if (dir === "HORIZONTAL") c.counterAxisAlignItems = "CENTER"; return c; };
const variants = (list, name, parent) => {
  const set = figma.combineAsVariants(list, parent); set.name = name;
  set.layoutMode = "HORIZONTAL"; set.primaryAxisSizingMode = "AUTO"; set.counterAxisSizingMode = "AUTO"; set.counterAxisAlignItems = "MIN";
  set.itemSpacing = 16; set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 16; set.fills = [];
  return set;
};
const bset = figma.currentPage.query('COMPONENT_SET[name="Button"]').first();
if (!bset) throw new Error("Button 컴포넌트가 없어요. pnpm figma components 를 먼저 넣어요");
const button = (variant, size, s) => {
  const main = bset.children.find((c) => c.name === "variant=" + variant + ", size=" + size);
  const i = main.createInstance(); const key = Object.keys(i.componentProperties).find((k) => k.startsWith("라벨"));
  i.setProperties({ [key]: s }); return i;
};

for (const old of figma.currentPage.query('SECTION[name="Fettle 컴포넌트 · 추가"]').toArray()) old.remove();
const base = figma.currentPage.query('SECTION[name="Fettle 컴포넌트"]').first();
const right = figma.currentPage.children.filter((n) => n.type === "SECTION" && n.name === "Fettle 컴포넌트" || n.name.startsWith("Fettle 토큰") || n.name.startsWith("예시 위젯")).reduce((e, n) => Math.max(e, n.x + n.width), 0);
const section = figma.createSection(); section.name = "Fettle 컴포넌트 · 추가";
section.x = right + 120; section.y = 0; section.fills = [paint("surface/canvas")];
const board = figma.createAutoLayout("HORIZONTAL"); board.name = "board"; board.fills = [];
board.layoutWrap = "WRAP"; board.itemSpacing = 40; board.counterAxisSpacing = 48;
board.paddingLeft = board.paddingRight = 40; board.paddingTop = 88; board.paddingBottom = 40;
section.appendChild(board); board.x = 0; board.y = 0; board.resize(1480, 100); board.primaryAxisSizingMode = "FIXED"; board.counterAxisSizingMode = "AUTO";
const made = [];
const put = (n) => { board.appendChild(n); made.push(n.id); return n; };

// 스위치
put(variants([true, false].map((on) => {
  const c = figma.createComponent(); c.name = "on=" + on; c.resize(44, 26); c.cornerRadius = 999;
  c.fills = [paint(on ? "accent/default" : "line/strong")];
  const k = dot(20, "surface/raised"); c.appendChild(k); k.x = on ? 21 : 3; k.y = 3; return c;
}), "Switch", board));

// 체크박스
put(variants([true, false].map((on) => {
  const c = comp("checked=" + on); gap(c, "space/2");
  const box = figma.createFrame(); box.name = "box"; box.resize(20, 20); radius(box, "radius/1");
  box.layoutMode = "HORIZONTAL"; box.primaryAxisAlignItems = "CENTER"; box.counterAxisAlignItems = "CENTER"; box.primaryAxisSizingMode = "FIXED"; box.counterAxisSizingMode = "FIXED";
  if (on) { box.fills = [paint("accent/default")]; box.appendChild(icon("check", "accent/on")); } else { box.fills = [paint("surface/raised")]; box.strokes = [paint("line/strong")]; box.strokeWeight = 1.5; }
  c.appendChild(box); const t = text("서비스 이용약관", "Regular", "font-size/base", "text/default"); c.appendChild(t); label(c, t, "라벨", "서비스 이용약관"); return c;
}), "Checkbox", board));

// 라디오
put(variants([true, false].map((on) => {
  const c = comp("selected=" + on); gap(c, "space/2");
  const ring = figma.createFrame(); ring.name = "ring"; ring.resize(20, 20); ring.cornerRadius = 999; ring.fills = [paint("surface/raised")];
  ring.strokes = [paint(on ? "accent/default" : "line/strong")]; ring.strokeWeight = on ? 6 : 1.5; ring.strokeAlign = "INSIDE";
  c.appendChild(ring); const t = text("내가 부담", "Regular", "font-size/base", "text/default"); c.appendChild(t); label(c, t, "라벨", "내가 부담"); return c;
}), "Radio", board));

// 칩(토글)
put(variants([true, false].map((on) => {
  const c = comp("selected=" + on); pad(c, "space/4", "space/2"); c.cornerRadius = 999; c.fills = [paint(on ? "accent/default" : "surface/sunken")];
  const t = text("수", SEMI, "font-size/sm", on ? "accent/on" : "text/default"); c.appendChild(t); label(c, t, "라벨", "수"); return c;
}), "Chip", board));

// 세그먼트
{
  const c = comp("Segment"); c.fills = [paint("surface/sunken")]; radius(c, "radius/2"); c.paddingLeft = c.paddingRight = c.paddingTop = c.paddingBottom = 3; c.itemSpacing = 2;
  ["금액", "건수", "비율"].forEach((s, i) => {
    const it = row("item " + (i + 1)); pad(it, "space/3", "space/1"); radius(it, "radius/1"); if (i === 0) it.fills = [paint("surface/raised")];
    c.appendChild(it); const t = text(s, i === 0 ? SEMI : "Regular", "font-size/sm", i === 0 ? "text/default" : "text/muted"); it.appendChild(t); label(c, t, "항목 " + (i + 1), s);
  });
  put(c);
}

// 슬라이더
{
  const c = figma.createComponent(); c.name = "Slider"; c.resize(320, 24); c.fills = [];
  const track = figma.createRectangle(); track.resize(320, 6); track.cornerRadius = 3; track.fills = [paint("line/default")]; c.appendChild(track); track.y = 9;
  const fill = figma.createRectangle(); fill.resize(176, 6); fill.cornerRadius = 3; fill.fills = [paint("accent/default")]; c.appendChild(fill); fill.y = 9;
  const k = dot(22, "accent/default"); k.strokes = [paint("surface/raised")]; k.strokeWeight = 3; c.appendChild(k); k.x = 165; k.y = 1;
  put(c);
}

// 셀렉트와 검색창
const fieldBox = (name, lead, s, trail) => {
  const c = comp(name); c.primaryAxisSizingMode = "FIXED"; c.counterAxisSizingMode = "FIXED"; c.resize(320, H); pad(c, "space/4"); gap(c, "space/2"); radius(c, "radius/2");
  c.fills = [paint("surface/raised")]; c.strokes = [paint("line/strong")]; c.strokeWeight = 1;
  if (lead) c.appendChild(icon(lead, "text/subtle"));
  const t = text(s, "Regular", "font-size/base", lead ? "text/subtle" : "text/default"); c.appendChild(t); t.layoutSizingHorizontal = "FILL"; label(c, t, lead ? "안내 문구" : "값", s);
  if (trail) c.appendChild(icon(trail, "text/muted"));
  return put(c);
};
fieldBox("Select", null, "생활비 통장", "down");
fieldBox("SearchField", "search", "거래 내역 검색", null);

// 알림 배너: 톤 넷
const TONE = { info: "accent/default", positive: "status/positive", warning: "status/warning", negative: "status/negative" };
const NOTE = { info: ["새 기능", "카드 한도를 앱에서 바로 바꿀 수 있어요"], positive: ["자동이체를 등록했어요", "매달 25일에 보내요"], warning: ["비밀번호 변경 후 90일이 지났어요", "안전을 위해 바꿔 주세요"], negative: ["송금을 보내지 못했어요", "받는 계좌 정보를 다시 확인해 주세요"] };
const notice = put(variants(Object.keys(TONE).map((tone) => {
  const c = comp("tone=" + tone); c.primaryAxisSizingMode = "FIXED"; c.resize(360, 60); c.counterAxisAlignItems = "MIN"; pad(c, "space/3", "space/3"); gap(c, "space/3"); radius(c, "radius/3");
  // 톤은 점 색으로만 낸다. 상태 색을 바탕이나 테두리에 묶으면 렌더가 회색·검정으로 나왔다(12-04)
  c.fills = [paint("surface/raised")]; c.strokes = [paint(tone === "info" ? "accent/default" : "line/default")]; c.strokeWeight = 1;
  const d = dot(18, TONE[tone]); c.appendChild(d);
  const body = col("body"); body.itemSpacing = 2; c.appendChild(body); body.layoutSizingHorizontal = "FILL";
  const t = wrap(body, text(NOTE[tone][0], SEMI, "font-size/base", "text/default")); label(c, t, "제목", NOTE[tone][0]);
  const s = wrap(body, text(NOTE[tone][1], "Regular", "font-size/sm", "text/muted")); label(c, s, "설명", NOTE[tone][1]);
  c.appendChild(icon("x", "text/subtle")); return c;
}), "Notice", board));
notice.layoutMode = "VERTICAL";

// 토스트
{
  const c = comp("Toast"); pad(c, "space/4", "space/3"); gap(c, "space/2"); c.cornerRadius = 999; c.fills = [paint("surface/inverse")];
  c.appendChild(icon("check", "text/inverse")); const t = text("저장했어요", SEMI, "font-size/sm", "text/inverse"); c.appendChild(t); label(c, t, "문구", "저장했어요"); put(c);
}

// 툴팁
{
  const c = comp("Tooltip", "VERTICAL"); c.counterAxisAlignItems = "CENTER";
  const b = row("bubble"); pad(b, "space/3", "space/2"); radius(b, "radius/2"); b.fills = [paint("surface/inverse")];
  const t = text("수수료 0.1%", "Regular", "font-size/sm", "text/inverse"); b.appendChild(t); c.appendChild(b); label(c, t, "문구", "수수료 0.1%");
  const tip = figma.createPolygon(); tip.pointCount = 3; tip.rotation = 180; tip.resize(12, 7); tip.fills = [paint("surface/inverse")]; c.appendChild(tip); put(c);
}

// 진행 막대
{
  const c = comp("Progress", "VERTICAL"); c.primaryAxisSizingMode = "AUTO"; c.counterAxisSizingMode = "FIXED"; c.resize(320, 40); gap(c, "space/2");
  const head = row("head"); c.appendChild(head); head.layoutSizingHorizontal = "FILL"; head.primaryAxisAlignItems = "SPACE_BETWEEN";
  const a = text("여행사진_모음.zip", "Regular", "font-size/sm", "text/default"); head.appendChild(a); label(c, a, "이름", "여행사진_모음.zip");
  const b = text("32%", SEMI, "font-size/sm", "text/default"); head.appendChild(b); label(c, b, "값", "32%");
  const track = figma.createFrame(); track.name = "track"; track.resize(320, 8); track.cornerRadius = 4; track.fills = [paint("line/default")]; c.appendChild(track); track.layoutSizingHorizontal = "FILL";
  const fill = figma.createRectangle(); fill.name = "fill"; fill.resize(102, 8); fill.cornerRadius = 4; fill.fills = [paint("accent/default")]; track.appendChild(fill); fill.constraints = { horizontal: "MIN", vertical: "MIN" };
  put(c);
}

// 단계 표시
put(variants(["done", "current", "todo"].map((state, i) => {
  const c = comp("state=" + state, "VERTICAL"); c.counterAxisAlignItems = "CENTER"; gap(c, "space/1");
  const m = figma.createFrame(); m.name = "mark"; m.resize(24, 24); m.cornerRadius = 999; m.layoutMode = "HORIZONTAL"; m.primaryAxisAlignItems = "CENTER"; m.counterAxisAlignItems = "CENTER"; m.primaryAxisSizingMode = "FIXED"; m.counterAxisSizingMode = "FIXED";
  if (state === "done") { m.fills = [paint("accent/default")]; m.appendChild(icon("check", "accent/on")); }
  else { m.fills = [paint("surface/raised")]; m.strokes = [paint(state === "current" ? "accent/default" : "line/strong")]; m.strokeWeight = 1.5; m.appendChild(text(String(i + 1), SEMI, "font-size/xs", state === "current" ? "accent/text" : "text/muted")); }
  c.appendChild(m); const s = ["계좌", "한도", "확인"][i]; const t = text(s, state === "todo" ? "Regular" : SEMI, "font-size/sm", state === "todo" ? "text/muted" : "text/default"); c.appendChild(t); label(c, t, "라벨", s); return c;
}), "Step", board));

// 아바타
{
  const c = comp("Avatar"); c.primaryAxisAlignItems = "CENTER"; c.primaryAxisSizingMode = "FIXED"; c.counterAxisSizingMode = "FIXED"; c.resize(40, 40); c.cornerRadius = 999; c.fills = [paint("accent/soft")];
  const t = text("서아", SEMI, "font-size/sm", "accent/text"); c.appendChild(t); label(c, t, "이름", "서아"); put(c);
}

// 페이지네이션
{
  const c = comp("Pagination"); c.itemSpacing = 4; c.appendChild(icon("left", "text/muted"));
  [1, 2, 3, 4, 5].forEach((n) => {
    const it = row("page " + n); it.primaryAxisAlignItems = "CENTER"; it.primaryAxisSizingMode = "FIXED"; it.counterAxisSizingMode = "FIXED"; it.resize(32, 32); radius(it, "radius/1");
    if (n === 2) it.fills = [paint("accent/default")];
    it.appendChild(text(String(n), n === 2 ? SEMI : "Regular", "font-size/sm", n === 2 ? "accent/on" : "text/muted")); c.appendChild(it);
  });
  c.appendChild(icon("right", "text/muted")); put(c);
}

// 하단 탭바
{
  const c = comp("TabBar"); c.primaryAxisSizingMode = "FIXED"; c.resize(360, 64); pad(c, "space/2", "space/2"); c.fills = [paint("surface/raised")]; c.strokes = [paint("line/default")]; c.strokeTopWeight = 1; c.strokeBottomWeight = c.strokeLeftWeight = c.strokeRightWeight = 0;
  ["홈", "혜택", "송금", "전체"].forEach((s, i) => {
    const it = col("tab " + (i + 1)); it.counterAxisAlignItems = "CENTER"; it.itemSpacing = 4; c.appendChild(it); it.layoutSizingHorizontal = "FILL";
    const ic = figma.createRectangle(); ic.name = "icon"; ic.resize(20, 20); ic.cornerRadius = 6; ic.fills = [paint(i === 0 ? "accent/default" : "line/strong")]; it.appendChild(ic);
    const t = text(s, i === 0 ? SEMI : "Regular", "font-size/xs", i === 0 ? "accent/text" : "text/subtle"); it.appendChild(t); label(c, t, "탭 " + (i + 1), s);
  });
  put(c);
}

// 다이얼로그
{
  const c = comp("Dialog", "VERTICAL"); c.counterAxisSizingMode = "FIXED"; c.resize(340, 100); pad(c, "space/5", "space/5"); gap(c, "space/4"); radius(c, "radius/4");
  c.fills = [paint("surface/raised")]; c.strokes = [paint("line/default")]; c.strokeWeight = 1;
  c.effects = [{ type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.12 }, offset: { x: 0, y: 12 }, radius: 32, spread: 0, visible: true, blendMode: "NORMAL" }];
  const t = wrap(c, text("자동이체를 해지할까요?", "Bold", "font-size/lg", "text/default")); label(c, t, "제목", "자동이체를 해지할까요?");
  const b = wrap(c, text("해지하면 다음 달부터 보내지 않아요. 언제든 다시 등록할 수 있어요.", "Regular", "font-size/base", "text/muted")); label(c, b, "본문", "해지하면 다음 달부터 보내지 않아요. 언제든 다시 등록할 수 있어요.");
  const acts = row("actions"); gap(acts, "space/2"); c.appendChild(acts); acts.layoutSizingHorizontal = "FILL";
  for (const [v, s] of [["secondary", "취소"], ["primary", "해지"]]) { const i = button(v, "md", s); acts.appendChild(i); i.layoutSizingHorizontal = "FILL"; }
  put(c);
}

// 빈 화면
{
  const c = comp("EmptyState", "VERTICAL"); c.counterAxisSizingMode = "FIXED"; c.resize(320, 100); c.counterAxisAlignItems = "CENTER"; pad(c, "space/5", "space/6"); gap(c, "space/3");
  const m = figma.createFrame(); m.name = "mark"; m.resize(56, 56); m.cornerRadius = 999; m.fills = [paint("accent/soft")]; m.layoutMode = "HORIZONTAL"; m.primaryAxisAlignItems = "CENTER"; m.counterAxisAlignItems = "CENTER"; m.primaryAxisSizingMode = "FIXED"; m.counterAxisSizingMode = "FIXED";
  m.appendChild(icon("search", "accent/text", 24)); c.appendChild(m);
  const t = text("찾는 거래가 없어요", SEMI, "font-size/lg", "text/default"); c.appendChild(t); label(c, t, "제목", "찾는 거래가 없어요");
  const b = wrap(c, text("기간이나 검색어를 바꿔 보세요", "Regular", "font-size/sm", "text/muted")); b.textAlignHorizontal = "CENTER"; label(c, b, "설명", "기간이나 검색어를 바꿔 보세요");
  c.appendChild(button("secondary", "md", "다시 시도")); put(c);
}

// 하단 CTA
{
  const c = comp("BottomCTA", "VERTICAL"); c.counterAxisSizingMode = "FIXED"; c.resize(360, 100); c.counterAxisAlignItems = "CENTER"; pad(c, "space/4", "space/4"); gap(c, "space/2"); c.fills = [paint("surface/canvas")];
  c.strokes = [paint("line/default")]; c.strokeTopWeight = 1; c.strokeBottomWeight = c.strokeLeftWeight = c.strokeRightWeight = 0;
  const t = text("송금한 뒤에는 취소할 수 없어요", "Regular", "font-size/sm", "text/muted"); c.appendChild(t); label(c, t, "안내", "송금한 뒤에는 취소할 수 없어요");
  const i = button("primary", "lg", "500,000원 보내기"); c.appendChild(i); i.layoutSizingHorizontal = "FILL"; put(c);
}

const title = figma.createText(); title.fontName = { family: FAM, style: "Bold" }; title.characters = "Fettle 컴포넌트 · 추가"; title.fontSize = 24; title.fills = [paint("text/default")];
section.appendChild(title); title.x = 40; title.y = 32; made.push(title.id);
section.resizeWithoutConstraints(board.width, board.height);
// 아래는 위젯 캡처 줄이라 겹치지 않게 위로 올린다
section.y = -Math.ceil(section.height) - 120;
await section.screenshot({ scale: 0.6 });
return { sectionId: section.id, font: FAM, createdNodeIds: made, count: made.length - 1 };`;
