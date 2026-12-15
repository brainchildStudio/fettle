// Tailwind v3 의 tailwind.config.{js,cjs,mjs,ts} 에서 theme.colors, theme.extend.colors 를 읽는다.
// 파일을 실행하지 않고 구문만 읽어요. 글자 그대로 적힌 색만 가져오고, 함수 호출, 변수, 전개(...)는 건너뛰어요.
import { host, parseSource } from "./host.ts";
import { colorToHex } from "./tokens-read.ts";

type N = { type: string; [k: string]: any };

const keyOf = (p: N): string | null => (p.computed ? null : p.key?.type === "Identifier" ? p.key.name : typeof p.key?.value === "string" || typeof p.key?.value === "number" ? String(p.key.value) : null);

const literal = (n: N | undefined): string | null => {
  if (!n) return null;
  if (n.type === "Literal" && typeof n.value === "string") return n.value;
  if (n.type === "TemplateLiteral" && n.expressions.length === 0 && n.quasis.length === 1) return n.quasis[0].value.cooked ?? n.quasis[0].value.raw;
  return null;
};

const prop = (obj: N | undefined, name: string): N | undefined => {
  if (obj?.type !== "ObjectExpression") return undefined;
  for (const p of obj.properties as N[]) if (p.type === "Property" && keyOf(p) === name) return p.value;
  return undefined;
};

/** 코드 어디에 있든 첫 theme: { ... } 객체를 찾는다 (module.exports, export default, 변수에 담은 설정 모두) */
function findTheme(node: unknown): N | undefined {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) {
    for (const x of node) {
      const r = findTheme(x);
      if (r) return r;
    }
    return undefined;
  }
  const n = node as N;
  if (n.type === "Property" && keyOf(n) === "theme" && n.value?.type === "ObjectExpression") return n.value;
  for (const [k, v] of Object.entries(n)) {
    if (k === "loc" || k === "range" || k === "parent") continue;
    const r = findTheme(v);
    if (r) return r;
  }
  return undefined;
}

function collect(obj: N | undefined, path: string[], out: Record<string, string>) {
  if (obj?.type !== "ObjectExpression") return;
  for (const p of obj.properties as N[]) {
    if (p.type !== "Property") continue; // ...전개는 건너뜀
    const k = keyOf(p);
    if (k === null) continue;
    const text = literal(p.value);
    if (text !== null) {
      const hex = colorToHex(text);
      if (hex) out[`--color-${[...path, ...(k === "DEFAULT" ? [] : [k])].join("-")}`] = hex;
    } else collect(p.value, k === "DEFAULT" ? path : [...path, k], out);
  }
}

/** tailwind.config 글에서 글자 그대로 적힌 색을 `--color-<경로>` 이름으로 모은다(DESIGN.md 머리말과 같은 이름 꼴). 색이 둘 미만이면 null */
export function tailwindConfigColors(file: string, text: string): Record<string, string> | null {
  if (!host.parse) return null;
  let program: unknown;
  try {
    program = parseSource(file, text, file.endsWith(".ts") ? "ts" : "js").program;
  } catch {
    return null;
  }
  const theme = findTheme(program);
  if (!theme) return null;
  const out: Record<string, string> = {};
  collect(prop(theme, "colors"), [], out);
  collect(prop(prop(theme, "extend"), "colors"), [], out);
  return Object.keys(out).length >= 2 ? out : null;
}
