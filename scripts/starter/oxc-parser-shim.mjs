// 배포 번들(플러그인, npm, MCP) 전용. ds-lint 가 쓰는 oxc-parser(네이티브 바이너리)를 순수 JS 파서(@babel/parser)로 바꿔 끼워 단일 파일로 묶는다.
// ds-lint 가 읽는 ESTree 모양(Literal, Property, JSXText 등)은 estree 플러그인이 맞춰 준다.
import { parse } from "@babel/parser";

export function parseSync(file, text, opts = {}) {
  const lang = opts.lang ?? "ts";
  const plugins = ["estree", ...(lang === "ts" ? ["typescript", "decorators-legacy"] : lang === "tsx" ? ["typescript", "jsx", "decorators-legacy"] : ["jsx"])];
  const ast = parse(text, { sourceType: "module", plugins, errorRecovery: true, allowReturnOutsideFunction: true });
  return { program: ast.program, comments: ast.comments ?? [], errors: ast.errors ?? [] };
}
