// Fettle 탭이 보여 줄 실측 값을 모아 src/harness/data.generated.ts 로 쓴다. 사용: pnpm harness:snapshot
// 규칙 원천, M0 기준선 대비 지금의 위반 수, 시연 화면 세 판의 위반 목록(요소 번호 포함)을 담는다.
import { readFileSync, writeFileSync } from "node:fs";
import { parseSync } from "oxc-parser";
import { RULES } from "../rules/rules.ts";
import { DEFAULT_CONFIG, collectFiles, lintPaths, lintSource, loadConfig, summarize, type Violation } from "../tools/ds-lint/lint.ts";

const root = process.cwd();
const cfg = { ...loadConfig(root) };

/** JSX 여는 태그의 순서. 호스트 태그만 쓴 시연 화면에서는 화면의 k 번째 요소와 같아요. */
function elementIndexer(file: string, text: string) {
  const res = parseSync(file, text, { lang: "tsx" });
  const els: { start: number; end: number; open: number; tag: string; text: string }[] = [];
  const walk = (n: unknown) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(walk);
    const node = n as Record<string, unknown> & { type?: string; start?: number; end?: number; openingElement?: { start: number; name: { name?: string } }; children?: { type: string; value?: string }[] };
    if (node.type === "JSXElement" && node.openingElement) {
      const text = (node.children ?? []).find((c) => c.type === "JSXText" && c.value?.trim())?.value?.trim() ?? "";
      els.push({ start: node.start as number, end: node.end as number, open: node.openingElement.start, tag: node.openingElement.name.name ?? "?", text: text.slice(0, 14) });
    }
    for (const k of Object.keys(node)) if (k !== "type" && k !== "start" && k !== "end") walk(node[k]);
  };
  walk(res.program);
  els.sort((a, b) => a.open - b.open);
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") lineStarts.push(i + 1);
  const locate = (line: number, col: number) => {
    const off = lineStarts[line - 1] + col - 1;
    let best = -1;
    els.forEach((e, i) => {
      if (e.start <= off && off < e.end) best = i; // 정렬돼 있어 마지막으로 잡히는 것이 가장 안쪽
    });
    return best;
  };
  return { locate, elements: els.map((e) => ({ tag: e.tag, text: e.text })) };
}

const shape = (v: Violation, idx: (l: number, c: number) => number) => ({
  line: v.line,
  col: v.col,
  rule: v.ruleId,
  severity: v.severity,
  message: v.message,
  messageEn: v.messageEn ?? v.message,
  how: v.how,
  howEn: v.howEn ?? v.how,
  fixable: !!v.fix,
  element: idx(v.line, v.col),
});

function fixture(kind: "before" | "after" | "final") {
  const file = `fixtures/transfer-confirm.${kind}.tsx`;
  const text = readFileSync(file, "utf8");
  const { locate, elements } = elementIndexer(file, text);
  const list = lintSource(file, text, DEFAULT_CONFIG).map((v) => shape(v, locate));
  return { elements, violations: list };
}

const fx = { before: fixture("before"), after: fixture("after"), final: fixture("final") };

// 규칙별 위반 수: M0 기준선(docs/m2/baseline-m0.json) 대 지금(src)
const baseline = JSON.parse(readFileSync("docs/m2/baseline-m0.json", "utf8")) as { files: number; violations: { file: string; rule: string; snippet?: string; how: string; message: string; fixable: boolean }[] };
const now = lintPaths(["src"], root, cfg);
const widgetFiles = collectFiles(["src/widgets"], root, cfg)
  .map((f) => f.slice(root.length + 1))
  .filter((f) => f.endsWith(".tsx"));
const widgetNow = now.violations.filter((v) => v.file.startsWith("src/widgets/"));
const widgetBase = baseline.violations.filter((v) => v.file.startsWith("src/widgets/"));

const count = (list: { rule?: string; ruleId?: string; file: string }[], rule: string, scope?: Set<string>) => new Set(list.filter((v) => (v.rule ?? v.ruleId) === rule && (!scope || scope.has(v.file))).map((v) => v.file)).size;
const widgetSet = new Set(widgetFiles);

const rules = RULES.map((r) => {
  const baseAll = baseline.violations.filter((v) => v.rule === r.id);
  const baseW = widgetBase.filter((v) => v.rule === r.id);
  return {
    id: r.id,
    title: r.title,
    titleEn: r.titleEn,
    summary: r.summary,
    summaryEn: r.summaryEn,
    why: r.why,
    whyEn: r.whyEn,
    severity: r.severity,
    fix: r.fix,
    how: r.how,
    howEn: r.howEn,
    good: r.good,
    bad: r.bad,
    baseline: baseAll.length,
    now: now.violations.filter((v) => v.ruleId === r.id).length,
    widgetBaseline: baseW.length,
    widgetNow: widgetNow.filter((v) => v.ruleId === r.id).length,
    widgetFailBaseline: count(baseline.violations, r.id, widgetSet),
    widgetFailNow: count(now.violations, r.id, widgetSet),
    sample: (() => {
      // 짧은 원문 조각이 있는 위반을 예로 든다. 없으면 고치는 법만 보여 줘요.
      const pick = baseAll.find((v) => v.snippet && v.snippet.length <= 24 && !v.snippet.includes("<")) ?? baseAll[0];
      return pick ? { snippet: pick.snippet && pick.snippet.length <= 24 && !pick.snippet.includes("<") ? pick.snippet : "", how: pick.how } : null;
    })(),
    autoFixable: baseAll.filter((v) => v.fixable).length,
  };
});

const nameOf = (file: string) => file.replace(/^src\/widgets\//, "").replace(/\.tsx$/, "");
const widgets = widgetFiles.map((file) => ({
  name: nameOf(file),
  baseline: widgetBase.filter((v) => v.file === file).length,
  now: widgetNow.filter((v) => v.file === file).length,
}));

// 위젯(행) x 규칙(열) 위반 수. 점수판의 열지도가 쓴다.
const cell = (list: { file: string; rule?: string; ruleId?: string }[]) => widgetFiles.map((f) => RULES.map((r) => list.filter((v) => v.file === f && (v.rule ?? v.ruleId) === r.id).length));

// 훅 측정 기록(docs/m2/hook-measure.txt)에서 위반 파일과 깨끗한 파일 두 판을 가져온다.
const hookRaw = readFileSync("docs/m2/hook-measure.txt", "utf8").split("### ").slice(1);
const hookRun = (i: number) => {
  const t = hookRaw[i] ?? "";
  const code = Number(/종료 코드: (\d+)/.exec(t)?.[1] ?? 0);
  const err = t.split("stderr:")[1]?.trim() ?? "";
  const clean = (x: string) => x.split(root).join("$CLAUDE_PROJECT_DIR");
  return { code, stderr: err.startsWith("(비어") ? "" : clean(err), input: clean(/입력: (.*)/.exec(t)?.[1] ?? "") };
};

const data = {
  rules,
  board: {
    srcFiles: now.files,
    baselineFiles: baseline.files,
    baselineTotal: baseline.violations.length,
    nowTotal: now.violations.length,
    widgetFiles: widgetFiles.length,
    widgetBaselineTotal: widgetBase.length,
    widgetNowTotal: widgetNow.length,
    widgets,
    matrix: { baseline: cell(widgetBase), now: cell(widgetNow) },
    nowSummary: summarize(now.violations),
  },
  fixture: fx,
  hook: { violating: hookRun(0), clean: hookRun(1) },
};

const header = "// scripts/harness-snapshot.ts 가 만든 파일이에요. 직접 고치지 않아요. 다시 만들기: pnpm harness:snapshot\n";
const body = `export const HARNESS = ${JSON.stringify(data, null, 2)} as const;\n`;
writeFileSync("src/harness/data.generated.ts", header + body);
console.log(`규칙 ${rules.length}개, 위젯 ${widgetFiles.length}개, src 위반 ${baseline.violations.length} -> ${now.violations.length}`);
console.log(`시연 화면: 원본 ${fx.before.violations.length} -> --fix 뒤 ${fx.after.violations.length} -> 손질 뒤 ${fx.final.violations.length}`);
