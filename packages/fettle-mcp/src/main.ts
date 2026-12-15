// npm 패키지 진입점. 설치한 프로젝트(FETTLE_PROJECT_DIR, 옛 이름 HARNESS_PROJECT_DIR, CLAUDE_PROJECT_DIR, 없으면 현재 폴더)를 기준으로 삼은 뒤 레포용 서버(tools/ds-mcp/index.ts)를 그대로 띄워요.
import { projectRootFromEnv, setProjectRoot } from "../../../tools/ds-mcp/core.ts";

setProjectRoot(projectRootFromEnv());
await import("../../../tools/ds-mcp/index.ts");
