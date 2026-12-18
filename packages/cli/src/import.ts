// import: oh-my-design(oh-my-design.kr, MIT)의 DESIGN.md 를 받아 루트에 두고, 거기서 토큰 CSS 와 설정(typeScale, spaceStep)을 만든다.
// DESIGN.md 가 원본이고 CSS 는 생성물이에요. `--sync` 는 네트워크 없이 DESIGN.md 에서 CSS 와 설정만 다시 만들어요.
// 지키는 것: 이미 있는 것은 덮어쓰지 않음(--force 일 때만 .bak 을 남기고 DESIGN.md 교체), --dry-run 은 파일 0개, 글꼴 파일은 받지 않음.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { discoverBaseline } from "../../../tools/ds-lint/discover.ts";
import { readTokenSet } from "../../../tools/ds-lint/node-host.ts";
import { BRAND, CLI } from "./brand.ts";
import { GENERATED_MARK, parseOmd, renderCss, type OmdTokens } from "./design-md.ts";
import { baseConfig, CONFIG_FILE } from "./init.ts";

export const DEFAULT_CSS = "src/styles/design-tokens.css";
const SITE = "https://oh-my-design.kr";
const NET_MS = 10_000;
/** 받아 가는 쪽이 누구인지 밝히는 이름표. 도구 이름과 버전만 넣어요. */
export const USER_AGENT = `${CLI}/${BRAND.version} (+https://github.com/brainchildStudio/fettle)`;
export const NOTICE =
  "이 파일은 oh-my-design 이 공개 화면과 문서로 다시 짠 참고 자료예요. 회사의 공식 파일이 아니고, 디자인과 로고는 각 회사의 것이에요. 공부·시안용으로 쓰고, 남의 브랜드로 보이는 제품을 공개하지 마세요.";

export interface ImportOptions {
  id?: string;
  /** 네트워크 대신 읽을 로컬 DESIGN.md */
  from?: string;
  /** 생성 CSS 위치(루트 기준). 기본 src/styles/design-tokens.css */
  css?: string;
  dryRun?: boolean;
  force?: boolean;
  sync?: boolean;
  /** 시험용으로 바꿔 끼우는 fetch */
  fetchImpl?: typeof fetch;
  now?: Date;
  timeoutMs?: number;
}

export interface ImportResult {
  code: number;
  /** 화면에 보여 줄 글. code 가 0 이 아니면 오류 출력으로 보내요 */
  lines: string[];
  /** 만들었거나 고친 파일(--dry-run 이면 만들 파일) */
  written: string[];
}

/** 명령줄 인자를 옵션으로. 틀리면 error 를 돌려줘요 */
export function parseImportArgs(args: string[]): { opts: ImportOptions } | { error: string } {
  const opts: ImportOptions = {};
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--sync") opts.sync = true;
    else if (a === "--css" || a === "--from") {
      const v = args[++i];
      if (!v || v.startsWith("--")) return { error: `${a} 뒤에는 경로를 적어요.` };
      if (a === "--css") opts.css = v;
      else opts.from = v;
    } else if (a.startsWith("--")) return { error: `알 수 없는 옵션이에요: ${a}` };
    else rest.push(a);
  }
  if (rest.length > 1) return { error: "id 는 하나만 적어요." };
  if (rest[0]) {
    if (!/^[a-z0-9-]+$/.test(rest[0])) return { error: `id 는 소문자, 숫자, 하이픈만 쓸 수 있어요: ${rest[0]}` };
    opts.id = rest[0];
  }
  if (!opts.id && !opts.from && !opts.sync) return { error: `사용법: ${CLI} import <id> [--dry-run] [--force] [--css 경로] [--from 파일]\n         ${CLI} import --sync   (DESIGN.md 에서 CSS 와 설정만 다시 만들어요)` };
  return { opts };
}

const fail = (...lines: string[]): ImportResult => ({ code: 1, lines, written: [] });
/** 파일에서 가져온 글이 안내문에 섞여도 em-dash 가 나가지 않게 */
const EM = String.fromCharCode(0x2014);
const posix = (p: string) => p.split(sep).join("/");

/** 받은 글의 BOM, 줄바꿈을 정리하고, 사이트판 꼬리말의 설치 권유 줄만 지운다(출처 줄은 남겨요). 꼬리말이 정확히 그 모양일 때만 */
export function cleanDesignMd(raw: string): string {
  const text = raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const out = text.replace(/\n(---\nSource: https:\/\/oh-my-design\.kr\/[^\n]*)\nInstall [^\n]*npx oh-my-design-cli@latest[^\n]*\n*$/, "\n$1\n");
  return out.endsWith("\n") ? out : `${out}\n`;
}

const lev = (a: string, b: string): number => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};

/** 목록에서 비슷한 id 셋 */
export function similarIds(id: string, ids: string[]): string[] {
  const scored = ids.map((x) => ({ x, d: x.includes(id) || id.includes(x) ? 0 : lev(id, x) })).filter((s) => s.d <= Math.max(2, Math.floor(id.length / 3)));
  return scored.sort((a, b) => a.d - b.d || a.x.localeCompare(b.x)).slice(0, 3).map((s) => s.x);
}

type Net = { ok: true; text: string; source: string } | { ok: false; lines: string[] };

async function download(id: string, f: typeof fetch, ms: number): Promise<Net> {
  const signal = AbortSignal.timeout(ms);
  const headers = { "user-agent": USER_AGENT };
  const netFail: Net = { ok: false, lines: [`받지 못했어요. oh-my-design.kr 에서 ${ms / 1000}초 안에 답을 받지 못했어요.`, `파일을 직접 받아 \`${CLI} import --from <DESIGN.md 경로>\` 로 알려 주세요.`] };
  try {
    const l = await f(`${SITE}/llms.txt`, { signal, headers });
    if (l.ok) {
      const ids = [...(await l.text()).matchAll(/^- ([a-z0-9-]+): https:\/\/oh-my-design\.kr\//gm)].map((m) => m[1]);
      if (ids.length && !ids.includes(id)) {
        const near = similarIds(id, ids);
        return { ok: false, lines: [`oh-my-design 에 \`${id}\` 라는 id 가 없어요.`, ...(near.length ? [`비슷한 id: ${near.join(", ")}`] : []), `전체 목록은 ${SITE}/llms.txt 에 있어요.`] };
      }
    }
  } catch {
    // 목록을 못 받아도 바로 받아 보고 404 면 멈춰요
  }
  const url = `${SITE}/${id}/design.md`;
  try {
    const r = await f(url, { signal, headers });
    if (r.status === 404) return { ok: false, lines: [`oh-my-design 에 \`${id}\` 라는 id 가 없어요. (${url} 이 404 예요)`] };
    if (!r.ok) return { ok: false, lines: [`받지 못했어요. ${url} 이 HTTP ${r.status} 를 돌려줬어요.`, `파일을 직접 받아 \`${CLI} import --from <DESIGN.md 경로>\` 로 알려 주세요.`] };
    const type = r.headers.get("content-type") ?? "";
    const text = await r.text();
    if (/html/i.test(type) || !/^﻿?---\s*\r?\n/.test(text)) return { ok: false, lines: [`${url} 이 DESIGN.md 가 아니에요. 서버가 다른 글을 돌려줬어요.`] };
    return { ok: true, text, source: url };
  } catch {
    return netFail;
  }
}

const findDesignMd = (root: string): string | undefined => {
  try {
    return readdirSync(root).find((n) => /^design\.md$/i.test(n));
  } catch {
    return undefined;
  }
};

const isGenerated = (abs: string): boolean => {
  try {
    return readFileSync(abs, "utf8").slice(0, 600).includes(GENERATED_MARK);
  } catch {
    return false;
  }
};

const reasonOf = (t: OmdTokens, section: string) => t.omitted.find((o) => o.section === section)?.reason;

/** 만든 토큰을 사람이 읽는 안내문으로 */
function describe(t: OmdTokens, finalSpaceStep: number | undefined, ruleOff: boolean): string[] {
  const out: string[] = [];
  out.push(`${t.name}: 색 ${t.colors}개${t.skippedColors ? `(투명 색 등 ${t.skippedColors}개는 넣지 않았어요)` : ""}`);
  const typo = reasonOf(t, "typography");
  out.push(
    t.typeScale
      ? `글자 단계 ${t.typeScale.length}개(${t.typeScale.join(", ")}px)${t.typeScale.length >= 12 ? ". 단계가 촘촘해서 거의 다 통과해요" : ""}`
      : typo !== undefined
        ? `글자 크기 칸이 비어 있어요(${typo || "이유 없음"}). type/scale 은 켜지 않아요`
        : `글자 크기가 ${t.sizes.length}개라 type/scale 은 켜지 않아요(3개 이상일 때만 켜요)`,
  );
  const space = reasonOf(t, "spacing");
  if (space !== undefined) out.push(`간격 칸이 비어 있어요(${space || "이유 없음"}). 간격 변수는 만들지 않았고 space/scale 은 꺼요`);
  else if (t.spacing === 0) out.push("간격 정보가 없어요. space/scale 은 꺼요");
  else if (t.spaceGcd === 1) out.push("간격 단계가 1px 이라 검사하지 않아요. space/scale 은 꺼요");
  else if (t.spaceStep === undefined) out.push("간격 값으로 단위를 정하지 못해 space/scale 은 꺼요");
  else out.push(`간격 단계 ${t.spaceStep}px`);
  if (ruleOff) out.push(`${CONFIG_FILE} 의 rules 에 space/scale: off 를 적었어요`);
  else if (finalSpaceStep === undefined && t.spaceStep === undefined) out.push("space/scale 은 설정에서 이미 정해 둔 대로 둬요");
  for (const o of t.omitted) if (!["spacing", "typography"].includes(o.section)) out.push(`OmD 가 비워 둔 칸: ${o.section}${o.reason ? ` (${o.reason})` : ""}`);
  return out;
}

function fontNotes(t: OmdTokens): string[] {
  if (!t.fonts.length) return ["글꼴 정보가 없어서 --font-* 변수는 만들지 않았어요"];
  const out: string[] = [];
  for (const f of t.fonts) {
    if (!f.brand) continue;
    if (f.redistributable) out.push(`글꼴 ${f.brand}: 공개 배포 글꼴로 적혀 있어요. 라이선스는 원 배포처 기준이에요`);
    else out.push(`주의, 글꼴 ${f.brand}: 재배포 권리를 확인하지 못했어요. 글꼴 파일을 프로젝트에 넣지 마세요. 파일은 받지 않았고 이름만 적었어요`);
    if (f.substitutes.length) out.push(`  대체 글꼴(브랜드 글꼴 아님): ${f.substitutes.join(", ")}`);
    else if (f.suggest?.length) out.push(`  대체 글꼴이 없어요. 없으면 ${f.suggest.join(", ")} 을 권해요(스택에는 넣지 않았어요)`);
  }
  return out;
}

function contrastNotes(t: OmdTokens): string[] {
  if (!t.gaps.length) return [];
  return [
    "브랜드 원래 값 중에 글자와 바탕의 대비가 4.5:1 에 못 미치는 짝이 있어요. 그대로 쓰면 contrast/aa 오류가 나요. 자동으로 예외를 넣지 않아요",
    ...t.gaps.slice(0, 5).map((g) => `  - 글자 ${g.fg} / 바탕 ${g.bg}: ${g.ratio}:1`),
    "  의도한 브랜드 값이면 그 줄 위에 `// ds-allow contrast/aa: 사유` 를 달거나, ds-lint.config.json 의 rules 로 세기를 바꿔요",
  ];
}

type Cfg = Record<string, unknown>;

export async function runImport(dir: string, opts: ImportOptions = {}): Promise<ImportResult> {
  const root = resolve(dir);
  const sync = !!opts.sync;
  const dry = !!opts.dryRun;

  // 1) DESIGN.md 글 얻기
  const existingName = findDesignMd(root);
  const existingMd = existingName ? cleanDesignMd(readFileSync(join(root, existingName), "utf8")) : undefined;
  let md: string;
  let source: string;
  if (sync) {
    if (existingMd === undefined) return fail(`DESIGN.md 가 없어요. 먼저 \`${CLI} import <id>\` 로 받아요.`);
    md = existingMd;
    source = "DESIGN.md";
  } else if (opts.from) {
    const p = resolve(root, opts.from);
    if (!existsSync(p)) return fail(`파일이 없어요: ${opts.from}`);
    md = cleanDesignMd(readFileSync(p, "utf8"));
    source = `로컬 파일 ${basename(p)}`;
  } else {
    const net = await download(opts.id!, opts.fetchImpl ?? fetch, opts.timeoutMs ?? NET_MS);
    if (!net.ok) return fail(...net.lines);
    md = cleanDesignMd(net.text);
    source = net.source;
  }

  // 2) 읽기
  const parsed = parseOmd(md);
  if (!parsed.ok) {
    if (parsed.reason === "few-colors") return fail("기준으로 쓰기엔 색이 적어요(색이 2개 미만). 아무 파일도 만들지 않았어요.");
    if (parsed.reason === "no-front-matter") return fail("머리말(맨 위 --- 로 싼 부분)이 없는 DESIGN.md 예요. 이 형식(oh-my-design Core v2)은 아직 못 읽어요.");
    return fail("머리말에 name 이 없어서 읽지 못했어요.");
  }
  const t = parsed.tokens;

  // 3) DESIGN.md 를 덮어쓸지
  const sameMd = existingMd !== undefined && existingMd === md;
  if (!sync && existingName && !sameMd && !opts.force)
    return fail(`${existingName} 가 이미 있어서 멈췄어요. 아무 파일도 바꾸지 않았어요.`, `덮어쓰려면 --force 를 더해요(원본은 ${existingName}.bak 으로 남겨요).`);

  // 4) 설정과 기존 토큰 파일
  const cfgPath = join(root, CONFIG_FILE);
  let cfg: Cfg | undefined;
  if (existsSync(cfgPath)) {
    try {
      const v: unknown = JSON.parse(readFileSync(cfgPath, "utf8"));
      if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("not object");
      cfg = v as Cfg;
    } catch {
      return fail(`${CONFIG_FILE} 를 읽지 못했어요(JSON 이 아니에요). 아무 파일도 바꾸지 않았어요.`);
    }
  }
  const configured = Array.isArray(cfg?.tokensCss) ? (cfg!.tokensCss as unknown[]).filter((x): x is string => typeof x === "string").map((x) => posix(x)) : [];
  const generated = configured.find((f) => isGenerated(join(root, f)));
  const cssRel = posix(opts.css ?? generated ?? DEFAULT_CSS).replace(/^\.\//, "");
  const cssAbs = resolve(root, cssRel);
  const relToRoot = relative(root, cssAbs);
  if (isAbsolute(cssRel) || relToRoot.startsWith("..") || isAbsolute(relToRoot) || !cssRel.endsWith(".css")) return fail(`--css 는 프로젝트 안의 .css 파일이어야 해요: ${cssRel}`);
  if (existsSync(cssAbs) && !isGenerated(cssAbs)) return fail(`${cssRel} 가 이미 있고 ${CLI} 가 만든 파일이 아니에요. 아무 파일도 바꾸지 않았어요.`, "다른 위치를 --css 로 정해요.");

  let existing = configured.filter((f) => f !== cssRel);
  if (!configured.length) {
    const d = discoverBaseline(root);
    if (d.baseline.kind === "tailwind-config" && !sync)
      return fail(`${d.baseline.files[0]} 의 색이 이미 기준이에요. CSS 토큰과 함께 쓸 수 없어서 멈췄어요. 아무 파일도 바꾸지 않았어요.`);
    if ((d.baseline.kind === "css" || d.baseline.kind === "tailwind") && d.tokensCss) existing = d.tokensCss.map(posix).filter((f) => f !== cssRel);
  }
  if (existing.length && !opts.css && !sync && !generated)
    return fail(`기존 기준 ${existing.join(", ")} 이(가) 있어서 멈췄어요. 아무 파일도 바꾸지 않았어요.`, `함께 쓰려면 \`--css <새 경로>\` 를 더해요. 새 파일만 만들고, 같은 이름이면 기존 값이 이겨요.`);
  const taken = new Set<string>();
  if (existing.length) {
    const set = readTokenSet(existing, root);
    for (const n of [...Object.keys(set.light), ...Object.keys(set.dark)]) taken.add(n);
  }

  // 5) 만들 것
  const prev = existsSync(cssAbs) ? readFileSync(cssAbs, "utf8") : "";
  const prevFrom = prev.match(/ \* 출처: (.+)/)?.[1];
  const prevDate = prev.match(/ \* 받은 날: (\S+)/)?.[1];
  const date = (opts.now ?? new Date()).toISOString().slice(0, 10);
  const rendered = renderCss(t, { from: sync && prevFrom ? prevFrom : source, date: sync && prevDate ? prevDate : date, cli: CLI }, taken);

  const overwrite = sync || !!opts.force;
  const warnings: string[] = [];
  const next: Cfg = cfg ? { ...cfg } : { ...baseConfig(root) };
  // 생성 CSS 를 앞에 두면 같은 이름일 때 뒤에 오는 기존 파일의 값이 이겨요
  if (!configured.includes(cssRel)) next.tokensCss = [cssRel, ...existing];
  const setScale = (key: "typeScale" | "spaceStep" | "spaceAllow", want: number | number[] | undefined) => {
    const has = cfg !== undefined && key in cfg;
    if (want === undefined) {
      if (overwrite && has) delete next[key];
      return;
    }
    if (has && !overwrite && JSON.stringify(cfg![key]) !== JSON.stringify(want)) {
      warnings.push(`${CONFIG_FILE} 에 이미 ${key} 가 있어서 그대로 뒀어요(DESIGN.md 값: ${JSON.stringify(want)}). 바꾸려면 --force 를 더해요.`);
      return;
    }
    next[key] = want;
  };
  setScale("typeScale", t.typeScale);
  setScale("spaceStep", t.spaceStep);
  setScale("spaceAllow", t.spaceAllow);
  const rules = (next.rules && typeof next.rules === "object" ? next.rules : {}) as Record<string, unknown>;
  let ruleOff = false;
  if (next.spaceStep === undefined && rules["space/scale"] === undefined) {
    next.rules = { ...rules, "space/scale": "off" };
    ruleOff = true;
  } else if (next.spaceStep !== undefined && rules["space/scale"] === "off") warnings.push(`${CONFIG_FILE} 의 rules 에 space/scale: off 가 있어서 간격 검사는 꺼진 채예요. 켜려면 그 줄을 지워요.`);
  const configText = `${JSON.stringify(next, null, 2)}\n`;
  const configChanged = !cfg || configText !== readFileSync(cfgPath, "utf8");

  // 6) 안내문
  const lines: string[] = [NOTICE, ""];
  if (dry) lines.push("시험 실행이에요. 파일은 하나도 만들지 않아요.");
  lines.push(...describe(t, next.spaceStep as number | undefined, ruleOff));
  const mdWrite = !sync && !sameMd;
  const plan: { file: string; label: string }[] = [];
  const bak = mdWrite && existingName ? uniqueBak(root, existingName) : undefined;
  if (bak) plan.push({ file: basename(bak), label: "백업" });
  if (mdWrite) plan.push({ file: existingName ?? "DESIGN.md", label: existingName ? "바꿈" : "새로" });
  plan.push({ file: cssRel, label: prev ? "다시 만듦" : "새로" });
  if (configChanged) plan.push({ file: CONFIG_FILE, label: cfg ? "바꿈" : "새로" });
  lines.push("", ...plan.map((p) => `${dry ? "쓸 파일" : "썼어요"}: ${p.file} (${p.label})`));
  if (rendered.skipped.length) warnings.push(`기존 토큰 파일에 같은 이름이 있어서 넣지 않았어요(기존 값 유지): ${rendered.skipped.join(", ")}`);
  if (t.renamed.length) warnings.push(`이름이 겹쳐서 번호를 붙였어요: ${t.renamed.slice(0, 6).join(", ")}${t.renamed.length > 6 ? ` 외 ${t.renamed.length - 6}개` : ""}`);
  const notes = [...fontNotes(t), ...contrastNotes(t), ...warnings].map((l) => (l.startsWith(" ") ? l : `- ${l}`));
  if (notes.length) lines.push("", ...notes);
  lines.push("", dry ? `쓰려면 \`--dry-run\` 없이 다시 돌려요.` : `다음: \`${CLI} lint\` 로 지금 위반이 얼마나 있는지 확인해요. DESIGN.md 를 고쳤다면 \`${CLI} import --sync\` 로 CSS 를 다시 만들어요.`);

  // 7) 쓰기 (dry-run 이면 여기서 끝)
  const written = plan.map((p) => p.file);
  const out = lines.map((l) => l.split(EM).join("-"));
  if (dry) return { code: 0, lines: out, written };
  if (mdWrite) {
    if (bak) writeFileSync(bak, readFileSync(join(root, existingName!)), { flag: "wx" });
    writeFileSync(join(root, existingName ?? "DESIGN.md"), md);
  }
  mkdirSync(dirname(cssAbs), { recursive: true });
  writeFileSync(cssAbs, rendered.css);
  if (configChanged) writeFileSync(cfgPath, configText);
  return { code: 0, lines: out, written };
}

function uniqueBak(root: string, name: string): string {
  let p = join(root, `${name}.bak`);
  for (let i = 2; existsSync(p); i++) p = join(root, `${name}.bak${i}`);
  return p;
}
