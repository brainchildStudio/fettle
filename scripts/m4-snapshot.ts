// M4: docs/m4 의 측정 결과(before, after, ledger)를 Fettle 탭이 읽는 src/harness/apps.generated.ts 로 만든다.
// 다시 만들기: pnpm exec node scripts/m4-snapshot.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const here = resolve(import.meta.dirname, "..");
const read = (f: string) => JSON.parse(readFileSync(join(here, "docs/m4", f), "utf8"));
const ledger = read("ledger.json");

const apps = Object.entries(ledger.apps as Record<string, any>).map(([id, l]) => {
  const before = read(`${id}-before.json`);
  const after = read(`${id}-after.json`);
  const rules = Object.entries(l.perRule as Record<string, { auto: number; manual: number; exception: number }>)
    .map(([rule, x]) => ({ rule, before: before.byRule[rule] as number, ...x }))
    .sort((a, b) => b.before - a.before);
  for (const r of rules) if (r.auto + r.manual + r.exception !== r.before) throw new Error(`${id} ${r.rule}: 합이 맞지 않아요`);
  const sum = (k: "auto" | "manual" | "exception") => rules.reduce((s, r) => s + r[k], 0);
  if (sum("auto") + sum("manual") + sum("exception") !== before.total) throw new Error(`${id}: 처음 위반 수와 합이 달라요`);
  return {
    id,
    label: l.label as string,
    stack: l.stack as string,
    before: before.total as number,
    after: after.total as number,
    auto: sum("auto"),
    manual: sum("manual"),
    exception: sum("exception"),
    files: before.scannedFiles as number,
    zeroSeconds: l.zeroSeconds as number,
    build: l.build as string,
    tests: l.tests as string,
    exceptions: l.exceptions as string,
    excluded: l.excluded as string,
    rules,
  };
});

writeFileSync(
  join(here, "src/harness/apps.generated.ts"),
  `// scripts/m4-snapshot.ts 가 만든 파일이에요. 직접 고치지 않아요. 다시 만들기: pnpm exec node scripts/m4-snapshot.ts\nexport const APPS = ${JSON.stringify(apps, null, 2)} as const;\n`,
);
console.log(apps.map((a) => `${a.id}: ${a.before} -> ${a.after} (자동 ${a.auto}, 손 ${a.manual}, 예외 ${a.exception})`).join("\n"));
