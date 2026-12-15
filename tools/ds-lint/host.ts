// 환경마다 다른 부분(파서, 파일 읽기)을 밖에서 꽂는 자리. core 는 node: 를 가져오지 않고 여기에 꽂힌 것만 써요.
// Node 는 lint.ts 가 oxc-parser 네이티브와 파일 읽기를, 브라우저는 browser.ts 가 같은 패키지의 wasm 빌드를 꽂아요.
import type { LintConfig, TokenScope } from "./types.ts";

/** oxc-parser 의 parseSync 와 같은 모양. 필요한 필드만 적었어요 */
export type ParseFn = (file: string, text: string, opts: { lang: "ts" | "tsx" | "js" }) => { program: any; comments: { value: string; start: number; end: number }[] };

export interface Host {
  parse?: ParseFn;
  /** tokensCss 파일들의 :root 커스텀 속성. 없으면 cfg.tokenVars 만 써요 */
  readRootVars?: (cfg: LintConfig) => Record<string, string>;
  /** tokensCss 의 어두운 테마 덮어쓰기 값. 없으면 어두운 테마를 따로 안 재요 */
  readDarkVars?: (cfg: LintConfig) => Record<string, string>;
  /** tokensCss 와 거기서 가져오는 CSS 가 정의한 변수 이름 */
  readTokenNames?: (cfg: LintConfig) => Set<string>;
  /** 머리말 주석 `ds-tokens: 경로` 가 가리킨 토큰 CSS 를 읽어 토큰 한 벌로. 파일이 없거나 색이 없으면 null(머리말을 무시해요) */
  scopeFromFiles?: (files: string[], root: string) => TokenScope | null;
  /** 검사 중인 파일이 상대 경로로 가져오는 CSS 가 정의한 변수 이름 */
  readImportedNames?: (file: string, text: string, cfg: LintConfig) => Set<string>;
}

export const host: Host = {};

export function parseSource(file: string, text: string, lang: "ts" | "tsx" | "js") {
  if (!host.parse) throw new Error("ds-lint: 파서가 꽂히지 않았어요. lint.ts(Node) 나 browser.ts(브라우저)로 가져와요");
  return host.parse(file, text, { lang });
}
