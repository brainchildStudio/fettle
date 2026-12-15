// PR 검사의 판정과 댓글 글. 파일 입출력이 없는 순수 함수라 시험하기 쉬워요.
import { RULES } from "../../rules/rules.ts";
import { designScore } from "../ds-lint/score.ts";
import type { Violation } from "../ds-lint/types.ts";

export const MARKER = "<!-- design-check -->";

export interface FileCheck {
  file: string;
  /** 기준(PR 이 갈라진 지점)의 위반. 새 파일이면 빈 목록 */
  base: Violation[];
  head: Violation[];
}

export interface LintInput {
  /** 바뀐 파일 중 검사 대상 */
  files: FileCheck[];
  /** 바뀐 파일 중 검사 대상이 아닌 수(문서, 시연 파일 등) */
  skipped: number;
  /** 레포 전체(src)의 지금 위반과 그중 바뀐 파일의 몫 */
  repo: { errors: number; warnings: number; changedBaseErrors: number; changedBaseWarnings: number; changedHeadErrors: number; changedHeadWarnings: number };
}

export interface RuleRow {
  id: string;
  title: string;
  base: number;
  head: number;
  delta: number;
}

export interface NewViolation {
  file: string;
  line: number;
  rule: string;
  severity: string;
  message: string;
  how: string;
  fixable: boolean;
}

export interface LintResult {
  files: string[];
  skipped: number;
  score: { base: number; head: number };
  repoScore: { base: number; head: number };
  rules: RuleRow[];
  added: NewViolation[];
  resolved: number;
  failed: boolean;
}

const sev = (vs: Violation[]) => ({ errors: vs.filter((v) => v.severity === "error").length, warnings: vs.filter((v) => v.severity === "warn").length });
const keyOf = (v: Violation) => `${v.ruleId}|${v.snippet ?? ""}|${v.message}`;

/** 기준과 지금을 견줘 새로 생긴 위반을 찾는다. 줄이 밀린 것은 새것이 아니라서 줄 번호는 키에 넣지 않아요. */
export function evaluateLint(input: LintInput): LintResult {
  const added: NewViolation[] = [];
  let resolved = 0;
  const baseAll: Violation[] = [];
  const headAll: Violation[] = [];
  for (const f of input.files) {
    baseAll.push(...f.base);
    headAll.push(...f.head);
    const pool = new Map<string, number>();
    for (const v of f.base) pool.set(keyOf(v), (pool.get(keyOf(v)) ?? 0) + 1);
    for (const v of f.head) {
      const left = pool.get(keyOf(v)) ?? 0;
      if (left > 0) pool.set(keyOf(v), left - 1);
      else added.push({ file: f.file, line: v.line, rule: v.ruleId, severity: v.severity, message: v.message, how: v.how, fixable: !!v.fix });
    }
    for (const n of pool.values()) resolved += n;
  }
  const rules = RULES.map((r) => {
    const base = baseAll.filter((v) => v.ruleId === r.id).length;
    const head = headAll.filter((v) => v.ruleId === r.id).length;
    return { id: r.id, title: r.title, base, head, delta: head - base };
  });
  const b = sev(baseAll);
  const h = sev(headAll);
  const r = input.repo;
  return {
    files: input.files.map((f) => f.file),
    skipped: input.skipped,
    score: { base: designScore(b.errors, b.warnings), head: designScore(h.errors, h.warnings) },
    repoScore: { base: designScore(r.errors - r.changedHeadErrors + r.changedBaseErrors, r.warnings - r.changedHeadWarnings + r.changedBaseWarnings), head: designScore(r.errors, r.warnings) },
    rules,
    added,
    resolved,
    failed: added.length > 0,
  };
}

export interface VisualShot {
  name: string;
  status: "same" | "changed" | "new" | "size";
  diffPixels: number;
  ratio: number;
}

export interface VisualResult {
  platform: string;
  threshold: number;
  shots: VisualShot[];
  failed: boolean;
}

export function evaluateVisual(platform: string, threshold: number, shots: VisualShot[]): VisualResult {
  return { platform, threshold, shots, failed: shots.some((s) => s.status === "changed" || s.status === "size") };
}

const pct = (r: number) => `${(r * 100).toFixed(3)}%`;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** PR 댓글 본문(마크다운). 같은 댓글을 계속 갱신하려고 맨 위에 표시를 달아요. */
export function renderComment(lint: LintResult | null, visual: VisualResult | null, opts: { runUrl?: string; fixCommand?: string } = {}): string {
  const out: string[] = [MARKER];
  const failed = !!lint?.failed || !!visual?.failed;
  out.push(`## 디자인 검사 ${failed ? "실패" : "통과"}`, "");

  if (lint) {
    const dScore = lint.score.head - lint.score.base;
    out.push(`**점수 ${lint.score.head}점** (기준 ${lint.score.base}점, ${signed(dScore)}) · 레포 전체 ${lint.repoScore.head}점 (기준 ${lint.repoScore.base}점)`, "");
    if (lint.files.length === 0) {
      out.push(`검사할 파일이 바뀌지 않았어요. 바뀐 파일 ${lint.skipped}개는 검사 대상이 아니에요.`, "");
    } else {
      const shown = lint.rules.filter((r) => r.base > 0 || r.head > 0);
      out.push("| 규칙 | 기준 | 이 PR | 변화 |", "|---|---:|---:|---:|");
      for (const r of shown) out.push(`| \`${r.id}\` ${r.title} | ${r.base} | ${r.head} | ${r.delta === 0 ? "0" : signed(r.delta)} |`);
      if (shown.length === 0) out.push("| 모든 규칙 | 0 | 0 | 0 |");
      out.push("", `바뀐 파일 ${lint.files.length + lint.skipped}개 중 ${lint.files.length}개를 검사했어요. 규칙 ${RULES.length}개 중 ${RULES.length - shown.length}개는 위반이 없어요.`, "");
      if (lint.added.length) {
        out.push(`### 새로 생긴 위반 ${lint.added.length}건`, "");
        for (const v of lint.added.slice(0, 20)) out.push(`- \`${v.file}:${v.line}\` \`${v.rule}\` ${v.message}${v.fixable ? " (자동 수정)" : ""}`, `  - ${v.how}`);
        if (lint.added.length > 20) out.push(`- 그 밖에 ${lint.added.length - 20}건이 더 있어요.`);
        const fixable = lint.added.filter((v) => v.fixable).length;
        out.push("", `자동 수정이 되는 것이 ${fixable}건이에요. \`${opts.fixCommand ?? "pnpm ds-lint --fix"} ${lint.files.join(" ")}\` 로 고치고 남은 것은 위 안내대로 고쳐 주세요.`, "");
      } else if (lint.resolved > 0) out.push(`이 PR 이 위반 ${lint.resolved}건을 줄였어요.`, "");
      else out.push("새로 생긴 위반이 없어요.", "");
    }
  }

  if (visual) {
    out.push("### 시각 회귀", "");
    const changed = visual.shots.filter((s) => s.status === "changed" || s.status === "size");
    const fresh = visual.shots.filter((s) => s.status === "new");
    if (changed.length === 0 && fresh.length === 0) out.push(`화면 ${visual.shots.length}장이 기준 이미지와 같아요.`, "");
    else {
      if (fresh.length) out.push(`기준 이미지가 아직 없는 화면이 ${fresh.length}장이에요. 아티팩트의 \`shots\` 를 \`tests/visual/baseline/${visual.platform}/\` 에 넣으면 기준이 돼요.`, "");
      if (changed.length) {
        out.push("| 화면 | 달라진 픽셀 | 비율 |", "|---|---:|---:|");
        for (const s of changed) out.push(`| ${s.name} | ${s.status === "size" ? "크기가 달라요" : s.diffPixels} | ${s.status === "size" ? "-" : pct(s.ratio)} |`);
        out.push("", `기준은 ${pct(visual.threshold)} 까지 같다고 봐요. 달라진 곳은 아티팩트의 \`diff\` 이미지에서 빨갛게 보여요.`, "");
      }
    }
  }

  if (opts.runUrl) out.push(`[실행 기록과 아티팩트](${opts.runUrl})`);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}
