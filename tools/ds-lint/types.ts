import type { Severity } from "../../rules/rules.ts";

/** 원본 글자 위치(UTF-16 오프셋)를 바꿔 쓰는 자동 수정 한 건 */
export interface Edit {
  start: number;
  end: number;
  text: string;
}

export interface Violation {
  file: string;
  line: number;
  col: number;
  ruleId: string;
  severity: Severity;
  /** 무엇이 문제인지 */
  message: string;
  /** 고칠 방법 (고칠 값을 알면 그 값까지) */
  how: string;
  /** 영문판 (작업대 lang=en). 한국어 글은 그대로 두고 같은 값을 영어로 */
  messageEn?: string;
  howEn?: string;
  /** --fix 가 적용할 수정. 없으면 직접 고쳐야 해요. */
  fix?: Edit;
  /** 바꿀 값은 알지만 자동으로는 안 바꾸고 확인을 부탁하는 경우. 출력에 [제안만] 으로 보여요 */
  suggest?: boolean;
  /** 잘린 원문 */
  snippet?: string;
  /** 주석 예외(ds-allow, ds-decor)로 건너뛴 위반. reportSuppressed 일 때만 나와요 */
  suppressed?: boolean;
}

/** 검사 기준(토큰)을 어디서 읽었는지. loadConfig 가 채우고, 출력 첫 줄에 보여 줘요 */
export interface Baseline {
  /** config: 설정의 tokensCss, css: :root 변수, tailwind: @theme, tailwind-config: tailwind.config 의 theme.colors, design-md: DESIGN.md 머리말, builtin: Fettle 자기 토큰, none: 못 찾음 */
  kind: "config" | "css" | "tailwind" | "tailwind-config" | "design-md" | "builtin" | "none";
  /** 검사 루트 기준 파일 */
  files: string[];
  /** 한 줄 설명 */
  line: string;
  /** none 일 때: 안내 글 */
  help?: string;
}

/** 폴더나 파일마다 다른 토큰 한 벌. 한 레포에 토큰 파일이 둘 이상일 때, 파일에서 가장 가까운 쪽을 기준으로 삼아요.
 * 파일 하나가 자기 토큰 파일을 고르는 방법은 셋이에요: 머리말 주석 `ds-tokens: 경로`(가장 먼저), `files` 글롭, `dir` 폴더 */
export interface TokenScope {
  /** 검사 루트 기준 폴더 (예: "src/design"). 이 안의 파일에만 적용해요 */
  dir?: string;
  /** 검사 루트 기준 파일 글롭 (예: ["src/legacy/**"]). 폴더보다 먼저 맞춰 봐요 */
  files?: string[];
  /** 이 폴더(파일)의 토큰 CSS */
  tokensCss: string[];
  /** 안 적으면 loadConfig 가 읽어서 채워요 */
  baseline?: Baseline;
  tokenTheme?: "light" | "dark";
  typeScale?: number[];
  typeTokens?: Record<string, string>;
  spaceStep?: number;
  spaceAllow?: number[];
}

export interface LintConfig {
  include: string[];
  ignore: string[];
  /** 훅이 건너뛸 경로 (일부러 규칙을 어긴 파일) */
  hookIgnore: string[];
  /** 컴포넌트의 눈에 보이는 높이(px). import 경로에 /ui/ 가 들어간 것만 */
  compHeights: Record<string, Record<string, number>>;
  /** 이 거리(OKLab) 안이고 색 계열이 같을 때만 hex 를 토큰으로 자동 수정해요 */
  maxColorDistance: number;
  /** 자동 수정은 안 해도 가까운 토큰을 제안하는 거리의 끝(기본 0.10). 이 위는 달라 보여서 알리기만 해요 */
  suggestColorDistance?: number;
  /** 켤 규칙 묶음(rules/presets.ts): ko, type, a11y, finance, brainchild. 기본은 색, 간격, 터치, 대비 넷만 */
  presets?: string[];
  /** auto(기본): 프로젝트의 토큰을 찾아 읽어요. builtin: Fettle 자기 토큰(Fettle 레포와 작업대 시연용) */
  tokens?: "auto" | "builtin";
  /** loadConfig 가 채운 기준 정보. 직접 적지 않아요 */
  baseline?: Baseline;
  /** 어두운 테마가 덮어쓰는 토큰 값(tokenVars 와 짝). loadConfig 가 채워요 */
  tokenVarsDark?: Record<string, string>;
  /** 아래는 앱마다 다른 기준(M4). tokensCss 를 안 적으면 loadConfig 가 프로젝트에서 찾아요. 경로는 검사 루트(--root) 기준 */
  /** 토큰이 적힌 CSS 파일. :root 의 커스텀 속성을 읽어요 */
  tokensCss?: string[];
  /** 토큰 한 벌이 어느 테마인지 (한 테마짜리 앱). 기본 light */
  tokenTheme?: "light" | "dark";
  /** token/exists 가 통과시킬 도구 변수 이름. 끝에 * 를 붙이면 앞부분 일치(예: "--radix-*"). --tw-* 는 기본 포함 */
  tokenAllow?: string[];
  /** 폴더별 토큰 한 벌. 가장 깊은 폴더가 이겨요. 자동 탐색이 채우고, 직접 적어도 돼요 */
  tokenScopes?: TokenScope[];
  /** 토큰 CSS 의 :root 커스텀 속성을 값으로 직접 받는다(브라우저처럼 파일을 못 읽는 곳). 있으면 tokensCss 파일은 읽지 않아요 */
  tokenVars?: Record<string, string>;
  /** 색 역할별 토큰 이름 정규식 (글자, 바탕, 선). 안 맞는 토큰은 「아무 쓰임」 후보로만 써요 */
  colorRoles?: { text?: string; bg?: string; line?: string };
  /** 알파 색을 rgb(var(--이름-rgb) / 알파) 로 옮길 때 붙는 이름 꼬리, 예: "-rgb" */
  channelSuffix?: string;
  /** 글자 크기 단계(px) */
  typeScale?: number[];
  /** 글자 크기 단계 -> 토큰 변수 이름, 예: { "12": "--fs-12" } */
  typeTokens?: Record<string, string>;
  /** 이 크기 미만은 늘 위반 */
  minTextPx?: number;
  /** 간격 단위(px). 기본 4 */
  spaceStep?: number;
  /** 단위에 안 맞아도 통과하는 간격 값 (헤어라인 1px 등) */
  spaceAllow?: number[];
  touchMinPx?: number;
  /** 문구 어조: haeyo(기본) 또는 hapsyo(합쇼체 앱) */
  copyTone?: "haeyo" | "hapsyo";
  /** 규칙 끄기·세기 바꾸기 */
  rules?: Record<string, "off" | "error" | "warn">;
  /** 규칙을 적용할 파일 범위(glob). 없으면 모든 파일 */
  ruleScopes?: Record<string, string[]>;
  /** 검사할 확장자. 기본 LINT_EXTENSIONS (+ 명시한 .md) */
  extensions?: string[];
  /** 검사 루트. loadConfig 가 채워요 */
  root?: string;
  /** 주석 예외로 건너뛴 위반도 suppressed 표시를 달아 함께 돌려줘요 (예외 건수 세기) */
  reportSuppressed?: boolean;
}

/** 검사하는 확장자. lint, check, 훅이 같이 써요 */
export const LINT_EXTENSIONS = [".ts", ".tsx", ".jsx", ".css", ".html"];
/** 화면 파일이지만 검사기가 읽지 못하는 확장자. 검사한 척하지 않고 검사하지 않았다고 알려요 */
export const UNREAD_EXTENSIONS = [".vue", ".svelte", ".astro"];
/** 설정이 없을 때의 검사 범위. init 은 이 가운데 있는 것만 설정에 적어요 */
export const SOURCE_PATHS = ["src", "app", "pages", "components", "lib", "index.html"];

export function unreadNote(files: string[]): string {
  const exts = [...new Set(files.map((f) => f.slice(f.lastIndexOf("."))))].join(", ");
  return `검사하지 않은 파일 ${files.length}개 (${exts} 는 아직 읽지 못해요): ${files.slice(0, 3).join(", ")}${files.length > 3 ? ` 외 ${files.length - 3}개` : ""}`;
}

export function brokenNote(files: string[]): string {
  return `구문 오류로 검사하지 못한 파일 ${files.length}개: ${files.slice(0, 5).join(", ")}${files.length > 5 ? ` 외 ${files.length - 5}개` : ""}`;
}

/** 검사 범위(include) 밖에 있는 화면 파일을 폴더별로 세고, include 에 더할 이름을 알려요 */
export function outsideNote(files: string[]): string {
  const by = new Map<string, number>();
  for (const f of files) {
    const top = f.includes("/") ? `${f.slice(0, f.indexOf("/"))}/` : f;
    by.set(top, (by.get(top) ?? 0) + 1);
  }
  const tops = [...by.keys()].sort();
  const rest = tops.length > 5 ? ` 외 ${tops.length - 5}곳` : "";
  const counts = tops.slice(0, 5).map((t) => `${t} ${by.get(t)}개`).join(", ");
  const names = tops.slice(0, 5).map((t) => `"${t.replace(/\/$/, "")}"`).join(", ");
  return `include 밖의 화면 파일 ${files.length}개는 검사하지 않았어요 (${counts}${rest}). 검사하려면 ds-lint.config.json 의 include 에 더해 주세요: ${names}${rest}`;
}

/** 화면 파일 확장자 */
export const SCREEN_EXTENSIONS = [".tsx", ".jsx", ".css", ".html"];

/** Fettle 자기 시연용(브라우저 작업대, 스냅샷, 테스트). 설치한 프로젝트는 lint.ts 의 loadConfig 가 기본을 따로 가져요 */
export const DEFAULT_CONFIG: LintConfig = {
  presets: ["brainchild"],
  tokens: "builtin",
  include: SOURCE_PATHS,
  ignore: ["**/node_modules/**", "src/tokens/**", "lib/tokens/**", "**/*.test.ts", "**/*.test.tsx", "**/*.test.jsx", "**/*.generated.ts"],
  hookIgnore: ["fixtures/**"],
  compHeights: {},
  maxColorDistance: 0.05,
};
