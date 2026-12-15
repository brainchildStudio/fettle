import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** 시험용 프로젝트 폴더를 만든다 */
export function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "fettle-"));
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
  return root;
}

export const TOKENS = ":root{--brand:#ff0000;--bg:#ffffff;--fg:#111111;--muted:#666666;--line:#dddddd}";
export const APP = { "package.json": '{"name":"demo-app"}', "src/index.css": TOKENS, "src/App.tsx": 'export const A = () => <p style={{ color: "#999999" }}>x</p>;\n' };
