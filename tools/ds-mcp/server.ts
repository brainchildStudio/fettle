// 디자인 시스템 MCP 서버. 규칙, 토큰, 컴포넌트를 조회하고 코드를 검사해요. 읽기 전용이라 파일을 쓰지 않아요.
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { DENSITIES, MOTIONS, NEUTRALS, PAIRINGS, PAPERS, THEMES, TRENDS } from "../../src/tokens/engine.ts";
import { getComponent, getRule, getTokens, lintCode, listComponents, listRules, readRepoFile, suggestFix } from "./core.ts";

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
const fail = (message: string) => ({ ...text(message), isError: true as const });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const dialsShape = z
  .object({
    preset: z.string().optional().describe("프리셋 이름. personal 또는 blue"),
    hue: z.number().min(0).max(360).optional().describe("브랜드 색상각"),
    primary: z.string().optional().describe("브랜드 색 hex(#rrggbb)"),
    neutral: z.enum(NEUTRALS).optional().describe("중성색 온도"),
    paper: z.enum(PAPERS).optional().describe("밝은 테마 바탕"),
    pairing: z.enum(PAIRINGS).optional().describe("글꼴 쌍"),
    radius: z.number().min(0).max(20).optional().describe("버튼 모서리 기준 px"),
    scale: z.number().min(90).max(130).optional().describe("큰 숫자 크기 %"),
    density: z.enum(DENSITIES).optional(),
    motion: z.enum(MOTIONS).optional(),
    theme: z.enum(THEMES).optional().describe("light 또는 dark"),
    trend: z.enum(TRENDS).optional().describe("등락색. kr 은 상승 빨강, global 은 상승 초록"),
  })
  .describe("다이얼 값. 안 준 것은 기본값이에요");

export function createServer(): McpServer {
  const server = new McpServer(
    { name: "fettle-mcp", version: "0.1.2" },
    {
      instructions:
        "디자인 규칙을 알려 주고 이 프로젝트의 토큰(자동으로 찾아 읽어요)을 기준으로 코드를 검사해요. 화면을 만들기 전에 list_rules 와 get_component 로 읽고, 만든 뒤에는 lint_code 로 확인하고(결과의 baseline 이 기준 파일이에요), 자동으로 고칠 수 있는 위반은 suggest_fix 로 고쳐요.",
    },
  );

  server.registerTool("list_rules", { title: "규칙 목록", description: "디자인 규칙 전체를 한 줄씩 돌려줘요. 아이디, 분류, 제목, 요약, 심각도, 고치는 방식이에요.", annotations: readOnly }, async () => text(listRules()));

  server.registerTool(
    "get_rule",
    { title: "규칙 한 개", description: "규칙 하나의 전문이에요. 이유, 고치는 법, 좋은 예, 나쁜 예, 예외 표시까지 담겨 있어요.", inputSchema: z.object({ id: z.string().describe("규칙 아이디. 예: color/token-only") }), annotations: readOnly },
    async ({ id }) => {
      const rule = getRule(id);
      return rule ? text(rule) : fail(`규칙 ${id} 이(가) 없어요. 있는 규칙: ${listRules().map((r) => r.id).join(", ")}`);
    },
  );

  server.registerTool(
    "get_tokens",
    {
      title: "토큰 계산",
      description: "이 프로젝트에 자기 토큰(CSS 변수, tailwind.config, DESIGN.md)이 있으면 그 토큰을 돌려줘요. Fettle 레포에서는 다이얼 값으로 토큰 엔진을 돌려 CSS 변수를 돌려주고(다이얼을 안 주면 기본 토큰), 대비를 맞추려고 엔진이 밀어 준 토큰도 함께 알려요.",
      inputSchema: z.object({ dials: dialsShape.optional(), prefix: z.string().optional().describe("이 접두로 시작하는 변수만. 예: --button-") }),
      annotations: readOnly,
    },
    async ({ dials, prefix }) => text(getTokens(dials ?? {}, prefix)),
  );

  server.registerTool("list_components", { title: "컴포넌트 목록", description: "화면을 만들 때 쓰는 공통 컴포넌트 목록이에요. 소스에서 뽑아서 늘 최신이에요.", annotations: readOnly }, async () => text(listComponents()));

  server.registerTool(
    "get_component",
    { title: "컴포넌트 한 개", description: "컴포넌트의 props, 기본값, 쓰는 토큰, 사용 예예요. 모두 소스에서 뽑아요.", inputSchema: z.object({ name: z.string().describe("컴포넌트 이름. 예: Button") }), annotations: readOnly },
    async ({ name }) => {
      const c = getComponent(name);
      return c ? text(c) : fail(`컴포넌트 ${name} 이(가) 없어요. 있는 컴포넌트: ${listComponents().map((x) => x.name).join(", ")}`);
    },
  );

  server.registerTool(
    "lint_code",
    {
      title: "코드 검사",
      description: "코드 문자열에 ds-lint 를 돌려 위반 목록과 점수를 돌려줘요. 파일을 쓰지 않아요. 점수는 100 에서 오류 5점, 경고 2점씩 빼요.",
      inputSchema: z.object({ code: z.string().describe("검사할 코드"), filename: z.string().optional().describe("확장자로 언어를 정해요. 기본 snippet.tsx") }),
      annotations: readOnly,
    },
    async ({ code, filename }) => text(lintCode(code, filename)),
  );

  server.registerTool(
    "suggest_fix",
    {
      title: "자동 수정 제안",
      description: "ds-lint --fix 가 하는 자동 수정을 코드 문자열에 적용하고 diff 로 돌려줘요. 자동으로 못 고치는 위반은 remaining 에 남아요. 파일은 쓰지 않아요.",
      inputSchema: z.object({ code: z.string().describe("고칠 코드"), filename: z.string().optional().describe("확장자로 언어를 정해요. 기본 snippet.tsx") }),
      annotations: readOnly,
    },
    async ({ code, filename }) => text(suggestFix(code, filename)),
  );

  const doc = (name: "llms.txt" | "DESIGN.md", title: string, description: string) =>
    server.registerResource(name, `ds://${name}`, { title, description, mimeType: name.endsWith(".md") ? "text/markdown" : "text/plain" }, async (uri) => ({
      contents: [{ uri: uri.href, mimeType: name.endsWith(".md") ? "text/markdown" : "text/plain", text: readRepoFile(name) }],
    }));
  doc("llms.txt", "llms.txt", "AI 가 먼저 읽는 요약. 규칙 한 줄씩과 작업 순서예요.");
  doc("DESIGN.md", "DESIGN.md", "토큰 값과 규칙 전문이에요.");

  return server;
}
