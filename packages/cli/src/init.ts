// init: 프로젝트의 토큰을 찾아 설정 파일, DESIGN.md, llms.txt 를 만든다. 이미 있는 파일은 건드리지 않고 건너뛰었다고 알려요.
// DESIGN.md 와 llms.txt 의 짜임은 lab/wedge 의 템플릿(토큰 사용 규칙, 색 표, 먼저 읽을 것, 규칙, 작업 순서)을 프로젝트의 실제 토큰으로 채우는 쪽으로 옮겨 왔어요.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { discoverBaseline, type Discovery } from "../../../tools/ds-lint/discover.ts";
import { readTokenSet } from "../../../tools/ds-lint/node-host.ts";
import { colorToHex, detectChannelSuffix, normalizeColors } from "../../../tools/ds-lint/tokens-read.ts";
import { SOURCE_PATHS } from "../../../tools/ds-lint/types.ts";
import "../../../tools/ds-lint/lint.ts";
import { CLI } from "./brand.ts";

export interface InitOptions {
  dryRun?: boolean;
}

export interface InitResult {
  root: string;
  /** 찾은 기준 한 줄 */
  baseline: string;
  created: string[];
  /** 이미 있어서 건드리지 않은 파일 */
  skipped: string[];
  /** 만들지 못한 이유 등 알릴 말 */
  notes: string[];
  /** 크게 알릴 주의: 기준 후보가 둘 이상일 때 등 */
  warnings: string[];
}

export const CONFIG_FILE = "ds-lint.config.json";

const projectName = (root: string) => {
  try {
    const n = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).name;
    if (typeof n === "string" && n) return n.replace(/^@[^/]+\//, "");
  } catch {
    // package.json 이 없거나 깨졌으면 폴더 이름
  }
  return basename(root);
};

interface Color {
  /** 원래 토큰 이름 (--brand) */
  name: string;
  /** DESIGN.md 에 적는 이름 (brand) */
  key: string;
  hex: string;
}

/** 토큰 이름에서 DESIGN.md 의 색 이름을 만든다: --color-primary -> primary, --brand -> brand */
const colorKey = (name: string) => name.replace(/^--(?:color-)?/, "").replace(/[^\w-]/g, "-") || "color";

function readColors(root: string, d: Discovery): Color[] {
  const raw = d.tokenVars ?? (d.tokensCss ? readTokenSet(d.tokensCss, root).light : {});
  const out: Color[] = [];
  for (const [name, value] of Object.entries(normalizeColors(raw))) {
    const hex = colorToHex(value);
    if (hex) out.push({ name, key: colorKey(name), hex });
  }
  return out;
}

function designMd(name: string, d: Discovery, colors: Color[]): string {
  const sizes = d.scales.typeScale;
  const step = d.scales.spaceStep;
  const source = d.baseline.files[0];
  const virtual = d.baseline.kind === "tailwind-config";
  const front = ["---", `name: ${name}`, "colors:", ...colors.map((c) => `  ${c.key}: "${c.hex}"`)];
  if (sizes?.length) front.push("typography:", ...sizes.map((px) => `  t${px}:\n    fontSize: ${px}px`));
  if (step) front.push("spacing:", ...[1, 2, 3, 4, 6, 8].map((n) => `  s${n}: ${n * step}px`));
  front.push("---", "");
  const rules = [
    `색은 아래 토큰으로만 써요. hex, rgb 값을 코드에 직접 쓰지 않아요${virtual ? " (이 프로젝트는 변수 없이 Tailwind 클래스로 써요)" : ""}`,
    ...(sizes?.length ? [`글자 크기는 ${sizes.join(", ")}px 단계에서 골라요`] : []),
    ...(step ? [`간격은 ${step}px 의 배수만 써요`] : []),
    "누르는 것은 높이가 44px 이상이에요",
    "글자 색은 바탕 위에서 대비 4.5:1 이상이에요",
    `값을 바꾸고 싶으면 코드가 아니라 \`${source}\` 를 고쳐요`,
  ];
  return [
    ...front,
    "# DESIGN.md",
    "",
    `${name} 의 디자인 규칙이에요. 화면을 만들거나 고치는 사람과 AI 는 이 문서의 토큰만 써요.`,
    "",
    `- 토큰의 정본은 \`${source}\` 예요. 이 문서는 \`${CLI} init\` 이 그 값을 옮겨 적은 것이라 값을 바꾸면 이 문서도 같이 고쳐요`,
    `- 확인은 \`${CLI} lint <파일>\` 로 해요. 편집 직후 훅이 같은 검사를 해요`,
    "",
    "## 1. 토큰 사용 규칙",
    "",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    "",
    "## 2. 색",
    "",
    "| 토큰 | 값 |",
    "|---|---|",
    ...colors.map((c) => `| \`${virtual ? c.key : `var(${c.name})`}\` | \`${c.hex}\` |`),
    "",
  ].join("\n");
}

function llmsTxt(name: string, d: Discovery): string {
  const source = d.baseline.files[0];
  return [
    `# ${name}`,
    "",
    "> 이 프로젝트의 디자인 규칙 요약이에요. 화면을 만들거나 고칠 때는 아래 규칙 안에서만 작업해요.",
    "",
    "## 먼저 읽을 것",
    "",
    "- [DESIGN.md](DESIGN.md): 토큰 값과 사용 규칙",
    `- [${source}](${source}): 토큰의 정본이에요. 이름 확인용이고 값은 여기서만 고쳐요`,
    "",
    "## 규칙",
    "",
    "- color/token-only: 색은 토큰으로만 써요",
    ...(d.tokensCss ? ["- token/exists: `var(--이름)` 의 이름은 토큰 CSS 에 있는 것만 써요"] : []),
    ...(d.scales.spaceStep ? [`- space/scale: 간격은 ${d.scales.spaceStep}px 의 배수만 써요`] : []),
    ...(d.scales.typeScale?.length ? [`- type/scale: 글자 크기는 ${d.scales.typeScale.join(", ")}px 단계만 써요`] : []),
    "- touch/min-44: 누르는 것은 높이 44px 이상이에요",
    "- contrast/aa: 글자와 바탕의 대비는 4.5:1 이상이에요",
    "",
    "## 작업 순서",
    "",
    "1. DESIGN.md 와 이 파일을 읽어요",
    "2. 화면 파일을 고쳐요",
    `3. \`${CLI} lint <바꾼 파일>\` 로 확인하고, 자동 수정은 \`${CLI} lint --fix <파일>\` 로 해요`,
    "",
  ].join("\n");
}

/** 새로 만드는 설정 파일의 바탕. init 과 import 가 같이 써요 */
export function baseConfig(root: string) {
  const include = SOURCE_PATHS.filter((s) => existsSync(join(root, s)));
  return {
    include: include.length ? include : ["src"],
    ignore: ["**/node_modules/**", "**/dist/**", "**/*.test.ts", "**/*.test.tsx", "**/*.test.jsx", "**/*.generated.ts", "src/tokens/**", "lib/tokens/**"],
    hookIgnore: [] as string[],
  };
}

export function runInit(dir: string, opts: InitOptions = {}): InitResult {
  const root = resolve(dir);
  const d = discoverBaseline(root);
  const result: InitResult = { root, baseline: d.baseline.line, created: [], skipped: [], notes: [], warnings: [] };
  const name = projectName(root);

  const put = (file: string, text: string) => {
    if (existsSync(join(root, file))) {
      result.skipped.push(file);
      return;
    }
    if (!opts.dryRun) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text, { flag: "wx" });
    }
    result.created.push(file);
  };

  const others = d.candidates ?? [];
  if (others.length) {
    result.warnings.push(
      `주의: 토큰 CSS 가 ${others.length + 1}개예요. 기준은 ${d.baseline.files[0]} 로 잡았고, 다른 것(${others.slice(0, 3).join(", ")}${others.length > 3 ? ` 외 ${others.length - 3}개` : ""})은 기준이 아니에요.`,
      `파일마다 기준이 다르면 그 파일 맨 위에 /* ds-tokens: 경로 */ 를 달거나, ${CONFIG_FILE} 의 tokenScopes 에 files 로 파일 패턴을 적어요.`,
    );
  }
  const rawVars = d.tokenVars ?? (d.tokensCss ? readTokenSet(d.tokensCss, root).light : {});
  const channelSuffix = detectChannelSuffix(rawVars);
  put(
    CONFIG_FILE,
    JSON.stringify(
      {
        ...baseConfig(root),
        ...(channelSuffix ? { channelSuffix } : {}),
      },
      null,
      2,
    ) + "\n",
  );
  if (channelSuffix) result.notes.push(`투명도용 채널 변수(${channelSuffix})를 찾아 channelSuffix 로 적었어요.`);

  const colors = d.baseline.kind === "none" ? [] : readColors(root, d);
  if (d.baseline.kind === "none" || colors.length === 0) {
    result.notes.push("토큰을 찾지 못해 DESIGN.md 와 llms.txt 는 만들지 않았어요. 토큰 CSS(:root 의 --color-... 변수)를 만든 뒤 다시 돌려요.");
    return result;
  }
  if (d.baseline.kind === "design-md") {
    result.notes.push("DESIGN.md 가 이미 기준이라 새로 만들지 않았어요.");
    put("llms.txt", llmsTxt(name, d));
    return result;
  }
  put("DESIGN.md", designMd(name, d, colors));
  put("llms.txt", llmsTxt(name, d));
  return result;
}
