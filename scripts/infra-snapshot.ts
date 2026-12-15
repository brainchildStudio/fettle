// Fettle 탭 「팀 인프라」가 보여 줄 실측 값을 src/harness/infra.generated.ts 로 쓴다. 사용: pnpm infra:snapshot
//   MCP 도구 목록과 호출 예: 서버를 실제로 띄워 SDK 클라이언트로 불러서 얻어요.
//   PR 댓글: 시연 파일(fixtures/pr-demo-screen.tsx)을 새 파일로 올린 PR 이라고 보고 PR 검사와 같은 함수로 만들어요.
//   점수 추이: 커밋마다 그때의 src 를 지금 규칙으로 다시 재요.
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { RULES } from "../rules/rules.ts";
import { buildTokens, DEFAULT_DIALS } from "../src/tokens/engine.ts";
import { evaluateLint, renderComment } from "../tools/design-check/check.ts";
import { inScope } from "../tools/design-check/lint.ts";
import { lintSource, loadConfig, summarize } from "../tools/ds-lint/lint.ts";
import { designScore } from "../tools/ds-lint/score.ts";

const root = process.cwd();
const cfg = loadConfig(root);
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

// ---------- MCP ----------
const client = new Client({ name: "infra-snapshot", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: ["tools/ds-mcp/index.ts"], cwd: root, stderr: "pipe" }));

type Schema = { properties?: Record<string, { type?: string; description?: string; enum?: string[] }>; required?: string[] };
const tools = (await client.listTools()).tools.map((t) => {
  const s = (t.inputSchema ?? {}) as Schema;
  return {
    name: t.name,
    title: t.title ?? t.name,
    description: t.description ?? "",
    args: Object.entries(s.properties ?? {}).map(([name, p]) => ({ name, type: p.enum ? p.enum.join(" | ") : (p.type ?? "object"), required: !!s.required?.includes(name), doc: p.description ?? "" })),
  };
});
const resources = (await client.listResources()).resources.map((r) => ({ uri: r.uri, name: r.name, description: r.description ?? "", mimeType: r.mimeType ?? "" }));

const sampleCode = `export const A = () => <button style={{ color: "#8a8a8a", padding: "7px" }}>확인하기</button>;`;
const call = async (name: string, args: Record<string, unknown>) => {
  const r = await client.callTool({ name, arguments: args });
  return (r.content as { text: string }[])[0].text;
};
const clip = (text: string, lines: number) => {
  const all = text.split("\n");
  return all.length <= lines ? text : `${all.slice(0, lines).join("\n")}\n  ... (${all.length - lines}줄 더)`;
};
const samples = [
  { tool: "lint_code", args: { code: sampleCode, filename: "a.tsx" }, result: clip(await call("lint_code", { code: sampleCode, filename: "a.tsx" }), 22) },
  { tool: "suggest_fix", args: { code: sampleCode, filename: "a.tsx" }, result: JSON.parse(await call("suggest_fix", { code: sampleCode, filename: "a.tsx" })).diff as string },
  { tool: "get_component", args: { name: "Button" }, result: clip(await call("get_component", { name: "Button" }), 26) },
  { tool: "get_tokens", args: { dials: { preset: "blue", theme: "dark" }, prefix: "--button-" }, result: clip(await call("get_tokens", { dials: { preset: "blue", theme: "dark" }, prefix: "--button-" }), 24) },
];
const components = JSON.parse(await call("list_components", {})).length as number;
await client.close();

// ---------- PR 댓글 ----------
const DEMO = "src/demo/pr-demo-screen.tsx";
const demoText = readFileSync("fixtures/pr-demo-screen.tsx", "utf8");
const demoViolations = lintSource(DEMO, demoText, cfg);
const demoSum = summarize(demoViolations);
const lint = evaluateLint({
  files: [{ file: DEMO, base: [], head: demoViolations }],
  skipped: 0,
  repo: { errors: demoSum.errors, warnings: demoSum.warnings, changedBaseErrors: 0, changedBaseWarnings: 0, changedHeadErrors: demoSum.errors, changedHeadWarnings: demoSum.warnings },
});
const visual = { platform: "linux", threshold: 0.001, failed: false, shots: Array.from({ length: 12 }, (_, i) => ({ name: `shot-${i}`, status: "same" as const, diffPixels: 0, ratio: 0 })) };
const commentMd = renderComment(lint, visual);

// ---------- 점수 추이 ----------
const commits = git("log", "--reverse", "--format=%h%x09%cs%x09%s").trim().split("\n").map((l) => l.split("\t"));
const scoreAt = (read: (f: string) => string, files: string[]) => {
  const all = files.flatMap((f) => lintSource(f, read(f), cfg));
  const s = summarize(all);
  return { score: designScore(s.errors, s.warnings), errors: s.errors, warnings: s.warnings };
};
// 커밋 제목은 화면에 내보내지 않고, 사람이 읽을 단계 이름으로 묶어요
const STAGES: [RegExp, string][] = [
  [/초기 세팅|gitignore|템플릿|계획/, "시작"],
  [/토큰/, "토큰 엔진"],
  [/ds-lint|규칙 원천/, "검사기"],
  [/Claude Code|훅/, "훅 연결"],
  [/M4|실제 앱/, "실제 앱 적용"],
  [/팀 인프라/, "팀 인프라"],
  [/Fettle 탭/, "Fettle 탭"],
  [/MCP/, "MCP 서버"],
  [/PR 디자인|시각 회귀|design-check/, "PR 검사"],
  [/클레이|아이콘/, "아이콘"],
  [/위젯|카탈로그/, "위젯 늘리기"],
  [/쇼케이스|보여 주기|진열장|갤러리|팀 스페이스/, "진열장"],
];
const stageOf = (subject: string) => STAGES.find(([re]) => re.test(subject))?.[1] ?? "정리";
const trend = commits
  .map(([hash, date, subject]) => {
    const files = git("ls-tree", "-r", "--name-only", hash, "--", "src").split("\n").filter((f) => f && extname(f) && inScope(f, cfg));
    if (files.length === 0) return null;
    return { label: hash, date, stage: stageOf(subject), files: files.length, ...scoreAt((f) => git("show", `${hash}:${f}`), files) };
  })
  .filter((p): p is NonNullable<typeof p> => p !== null);
const nowFiles = git("ls-files", "src").split("\n").filter((f) => f && inScope(f, cfg));
const now = scoreAt((f) => readFileSync(f, "utf8"), nowFiles);
trend.push({ label: "지금", date: "", stage: "현재", files: nowFiles.length, ...now });

const data = {
  stats: { rules: RULES.length, components, tokens: Object.keys(buildTokens(DEFAULT_DIALS).vars).length, tools: tools.length },
  tools,
  resources,
  samples,
  comment: { file: DEMO, md: commentMd, lint, visualShots: visual.shots.length },
  trend,
};
const header = "// scripts/infra-snapshot.ts 가 만든 파일이에요. 직접 고치지 않아요. 다시 만들기: pnpm infra:snapshot\n";
writeFileSync("src/harness/infra.generated.ts", `${header}export const INFRA = ${JSON.stringify(data, null, 2)} as const;\n`);
console.log(`도구 ${tools.length}개, 리소스 ${resources.length}개, 컴포넌트 ${components}개, 추이 ${trend.length}점, 시연 점수 ${lint.score.head}`);
console.log(trend.map((p) => `${p.label}:${p.score}`).join(" "));
