#!/usr/bin/env node
// stdio 로 도는 디자인 시스템 MCP 서버. .mcp.json 이 `node tools/ds-mcp/index.ts` 로 띄워요.
// stdout 은 프로토콜 전용이라 로그는 stderr 로만 써요.
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { setProjectRoot } from "./core.ts";
import { createServer } from "./server.ts";

// FETTLE_PROJECT_DIR 를 주면 그 프로젝트의 토큰과 컴포넌트가 기준이에요. 안 주면 이 레포예요. 옛 이름 HARNESS_PROJECT_DIR 도 읽어요.
const projectDir = process.env.FETTLE_PROJECT_DIR || process.env.HARNESS_PROJECT_DIR;
if (projectDir) setProjectRoot(projectDir);
const server = createServer();
await server.connect(new StdioServerTransport());
console.error("fettle-mcp: 준비됐어요 (stdio)");
