import { useState } from "react";
import { ChevronRight20Regular } from "@fluentui/react-icons";
import { Segment } from "@/ui";
import { cn } from "@/ui/cn";
import { Console, ConsoleTabs } from "./Console";
import { INFRA } from "./infra.generated";

const L = INFRA.comment.lint;

// ---------- 층 도식 ----------

const LAYERS = [
  { id: 1, lane: "공통 원천", title: "규칙 원천", file: "rules.ts", note: `규칙 ${INFRA.stats.rules}개를 한 곳에 적어요. 이유, 좋은 예, 나쁜 예가 함께 있어요` },
  { id: 2, lane: "공통 원천", title: "llms.txt · MCP", file: "tools/ds-mcp", note: `에이전트가 도구 ${INFRA.stats.tools}개로 규칙, 토큰, 컴포넌트를 묻고 코드를 검사해요` },
  { id: 3, lane: "개인 편집", title: "스킬 · 훅", file: ".claude/", note: "내 편집기에서 저장하는 순간 검사하고 위반을 돌려보내요" },
  { id: 4, lane: "팀", title: "PR 검사 · 시각 회귀", file: "design-check.yml", note: `PR 마다 규칙별 점수를 댓글로 남기고 화면 ${INFRA.comment.visualShots}장을 기준과 견줘요` },
  { id: 5, lane: "팀", title: "점수 추이", file: "pnpm design-check", note: "커밋마다 점수가 쌓여서 디자인이 좋아지는지 나빠지는지 보여요" },
] as const;

const LANES = [
  { name: "공통 원천", note: "한 곳에서 내보내요", line: "border-line-strong", grow: "@4xl:flex-[2]" },
  { name: "개인 편집", note: "나 혼자", line: "border-accent-text", grow: "@4xl:flex-[1]" },
  { name: "팀", note: "팀 전체가 함께", line: "border-heading", grow: "@4xl:flex-[2]" },
] as const;

/** 세 구역을 가로로 놓은 띠. 구역 위의 굵은 선이 그 층이 닿는 범위예요 */
function LayerDiagram() {
  return (
    <div>
      <div className="flex flex-col gap-8 @4xl:flex-row @4xl:gap-4">
        {LANES.map((lane) => (
          <section key={lane.name} aria-label={lane.name} className={cn("min-w-0 border-t-2 pt-3", lane.line, lane.grow)}>
            <p className="m-0 flex flex-wrap items-baseline gap-x-2">
              <span className="text-base font-bold text-heading">{lane.name}</span>
              <span className="text-xs text-secondary">{lane.note}</span>
            </p>
            <ol className="m-0 mt-4 flex list-none flex-col gap-6 p-0 @2xl:flex-row @2xl:gap-4">
              {LAYERS.filter((n) => n.lane === lane.name).map((n) => (
                <li key={n.id} className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-on tabular">{n.id}</span>
                    <h4 className="m-0 min-w-0 text-base font-bold text-heading">{n.title}</h4>
                  </div>
                  <p className="m-0 mt-2 font-mono text-xs break-words text-accent-text">{n.file}</p>
                  <p className="m-0 mt-1 text-xs text-secondary">{n.note}</p>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <p className="m-0 mt-6 text-xs text-secondary">1 번만 고치면 2 번부터 5 번이 같은 규칙을 읽어요. 편집기에서 놓친 위반은 4 번 PR 에서 한 번 더 잡혀요.</p>
    </div>
  );
}

// ---------- MCP ----------

const SAMPLE_NAMES = INFRA.samples.map((s) => s.tool);
type SampleName = (typeof SAMPLE_NAMES)[number];
const hasSample = (name: string): name is SampleName => SAMPLE_NAMES.some((s) => s === name);
const CALL = ["요청", "응답"] as const;

/** 왼쪽에서 도구를 고르면 오른쪽 판에 실제 호출이 나와요 */
function McpTools() {
  const [pick, setPick] = useState<SampleName>("lint_code");
  const [side, setSide] = useState<(typeof CALL)[number]>("응답");
  const sample = INFRA.samples.find((s) => s.tool === pick) ?? INFRA.samples[0];
  return (
    <div className="grid gap-8 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @4xl:gap-12">
      <div className="min-w-0">
        <p className="sc-eyebrow tabular">도구 {INFRA.tools.length}개</p>
        <ul className="m-0 mt-3 list-none border-b border-line p-0">
          {INFRA.tools.map((t) => {
            const on = t.name === pick;
            const args = (
              <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-tertiary">
                {t.args.length === 0 ? <span>인자 없음</span> : t.args.map((a) => <span key={a.name} title={a.doc}>{`${a.name}${a.required ? "" : "?"}`}</span>)}
              </span>
            );
            const body = (
              <>
                <span className="flex items-center justify-between gap-2">
                  <span className={cn("font-mono text-base font-semibold", on ? "text-accent-text" : "text-heading")}>{t.name}</span>
                  {hasSample(t.name) ? <ChevronRight20Regular aria-hidden className={cn("shrink-0", on ? "text-accent-text" : "text-tertiary")} /> : null}
                </span>
                <span className="mt-1 block text-xs text-secondary">{t.description}</span>
                {args}
              </>
            );
            return (
              <li key={t.name} className="border-t border-line">
                {hasSample(t.name) ? (
                  <button type="button" aria-pressed={on} onClick={() => hasSample(t.name) && setPick(t.name)} className={cn("block min-h-11 w-full cursor-pointer border-0 px-3 py-3 text-left transition-colors duration-mid", on ? "bg-accent-soft" : "bg-transparent hover:bg-accent-soft")}>
                    {body}
                  </button>
                ) : (
                  <div className="px-3 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="m-0 mt-2 text-xs text-tertiary">화살표가 있는 도구는 누르면 실제 호출이 옆에 나와요.</p>

        <p className="sc-eyebrow mt-8 tabular">리소스 {INFRA.resources.length}개</p>
        <ul className="m-0 mt-3 list-none p-0">
          {INFRA.resources.map((r) => (
            <li key={r.uri} className="flex flex-wrap items-baseline gap-x-3 border-t border-line px-3 py-3">
              <span className="font-mono text-base font-semibold text-heading">{r.uri}</span>
              <span className="text-xs text-secondary">{r.description}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex min-w-0 flex-col @4xl:sticky @4xl:top-4 @4xl:self-start">
        <Console maxHeight={420} title={sample.tool} right={<ConsoleTabs label="호출 보기" options={CALL} value={side} onChange={setSide} />}>
          {side === "요청" ? `${sample.tool}\n${JSON.stringify(sample.args, null, 2)}` : sample.result}
        </Console>
        <p className="m-0 mt-3 text-xs text-secondary">서버를 띄워 SDK 클라이언트로 부른 응답이에요. 왕복 시험이 같은 호출을 매번 확인해요.</p>

        <Console className="mt-6" title=".mcp.json">
          {`{ "mcpServers": { "ds": { "command": "node", "args": ["tools/ds-mcp/index.ts"] } } }`}
        </Console>
        <p className="m-0 mt-3 text-xs text-secondary">이 레포 안에서만 붙어요. ds-screen 스킬은 도구가 보이면 파일을 읽기 전에 도구부터 불러요.</p>
      </div>
    </div>
  );
}

// ---------- PR 댓글 ----------

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const SHOWN = L.rules.filter((r) => r.base > 0 || r.head > 0);

function CommentPreview() {
  const [view, setView] = useState<"미리보기" | "원문">("미리보기");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="m-0 text-lg font-bold text-heading">PR 댓글</h3>
        <Segment label="댓글 보기" options={["미리보기", "원문"] as const} value={view} onChange={setView} />
      </div>
      <p className="m-0 mt-1 text-base text-secondary tabular">
        시연 PR 에 규칙을 일부러 어긴 화면 {L.files.length}개를 넣었을 때 남는 댓글이에요. 같은 PR 에 다시 푸시하면 새 댓글이 아니라 이 댓글이 고쳐져요.
      </p>
      {view === "원문" ? (
        <Console className="mt-4" maxHeight={520} title="design-check 댓글 원문">
          {INFRA.comment.md}
        </Console>
      ) : (
        <article className="mt-4 overflow-hidden rounded-[var(--card-radius)] bg-raised ring-1 ring-line-strong">
          <header className="flex items-center gap-2 border-b border-line px-4 py-2">
            <span aria-hidden className="grid size-6 place-items-center rounded-full bg-accent text-xs font-bold text-accent-on">
              A
            </span>
            <span className="text-base font-semibold text-heading">github-actions</span>
            <span className="rounded-full px-2 text-xs font-semibold text-secondary ring-1 ring-line-strong">봇</span>
          </header>
          <div className="p-4">
            <h4 className="m-0 flex flex-wrap items-center gap-2 text-lg font-bold text-heading">
              디자인 검사 {L.failed ? "실패" : "통과"}
              <span className={cn("rounded-full px-2 py-1 text-xs font-semibold ring-1 ring-inset", L.failed ? "text-status-negative ring-status-negative" : "text-status-positive ring-status-positive")}>{L.failed ? "새 위반 있음" : "새 위반 없음"}</span>
            </h4>
            <p className="m-0 mt-3 text-base text-heading tabular">
              <strong>점수 {L.score.head}점</strong> (기준 {L.score.base}점, {signed(L.score.head - L.score.base)}) · 레포 전체 {L.repoScore.head}점 (기준 {L.repoScore.base}점)
            </p>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-base">
                <thead>
                  <tr className="text-left text-xs font-semibold text-secondary">
                    <th scope="col" className="border-b border-line p-2">
                      규칙
                    </th>
                    <th scope="col" className="border-b border-line p-2 text-right">
                      기준
                    </th>
                    <th scope="col" className="border-b border-line p-2 text-right">
                      이 PR
                    </th>
                    <th scope="col" className="border-b border-line p-2 text-right">
                      변화
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SHOWN.map((r) => (
                    <tr key={r.id}>
                      <td className="border-b border-line p-2 text-heading">
                        <code className="font-mono text-xs text-accent-text">{r.id}</code> {r.title}
                      </td>
                      <td className="border-b border-line p-2 text-right text-secondary tabular">{r.base}</td>
                      <td className="border-b border-line p-2 text-right text-heading tabular">{r.head}</td>
                      <td className={cn("border-b border-line p-2 text-right font-semibold tabular", r.delta > 0 ? "text-status-negative" : "text-secondary")}>{r.delta === 0 ? "0" : signed(r.delta)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h5 className="m-0 mt-4 text-base font-bold text-heading tabular">새로 생긴 위반 {L.added.length}건</h5>
            <ul className="m-0 mt-2 list-none p-0">
              {L.added.slice(0, 5).map((v, i) => (
                <li key={`${v.line}-${v.rule}-${i}`} className="border-b border-line py-2">
                  <p className="m-0 text-heading">
                    <code className="font-mono text-xs text-accent-text">
                      {v.file}:{v.line}
                    </code>{" "}
                    <code className="font-mono text-xs text-secondary">{v.rule}</code>
                  </p>
                  <p className="m-0 mt-1 text-xs text-secondary">
                    {v.message}
                    {v.fixable ? " (자동 수정)" : ""}
                  </p>
                </li>
              ))}
            </ul>
            <p className="m-0 mt-2 text-xs text-secondary tabular">그 밖에 {L.added.length - 5}건이 더 있고, 댓글에는 20건까지 나와요. 고치는 법은 위반마다 한 줄씩 붙어요.</p>

            <h5 className="m-0 mt-4 text-base font-bold text-heading">시각 회귀</h5>
            <p className="m-0 mt-1 text-xs text-secondary">화면 {INFRA.comment.visualShots}장이 기준 이미지와 같아요. 달라지면 달라진 곳을 빨갛게 칠한 이미지가 아티팩트로 남아요.</p>
          </div>
        </article>
      )}
    </div>
  );
}

// ---------- 점수 추이 ----------

type Point = { label: string; stage: string; score: number; demo?: boolean };
const POINTS: Point[] = [...INFRA.trend.map((p) => ({ label: p.label, stage: p.stage, score: p.score })), { label: "시연 PR", stage: "규칙을 어긴 화면 한 개를 더한 PR", score: L.repoScore.head, demo: true }];

function Trend() {
  const [i, setI] = useState(POINTS.length - 1);
  const cur = POINTS[i];
  return (
    <div>
      <h3 className="m-0 text-lg font-bold text-heading">점수 추이</h3>
      <p className="m-0 mt-1 text-base text-secondary">막대를 눌러 커밋별 점수를 봐요.</p>
      <div className="mt-5 flex items-end justify-between gap-3" aria-live="polite">
        <p className="m-0 min-w-0">
          <span className="block font-mono text-xs text-accent-text">{cur.label}</span>
          <span className="mt-1 block text-xs text-secondary">{cur.stage}</span>
        </p>
        <p className={cn("m-0 flex shrink-0 items-baseline gap-1", cur.demo ? "text-status-negative" : "text-heading")}>
          <span className="text-[36px] leading-none font-bold tracking-[-0.03em] tabular">{cur.score}</span>
          <span className="text-base font-semibold">점</span>
        </p>
      </div>
      <div role="group" aria-label="커밋별 점수" className="mt-4 flex h-44 items-end gap-px border-b border-line-strong @2xl:gap-1">
        {POINTS.map((p, k) => (
          <button key={`${p.label}-${k}`} type="button" aria-label={`${p.label} ${p.score}점`} aria-pressed={k === i} onClick={() => setI(k)} className="group relative flex h-full min-w-0 flex-1 cursor-pointer items-end border-0 bg-transparent p-0">
            <span
              className={cn("block w-full rounded-t-[2px] transition-opacity duration-mid", p.demo ? "bg-status-negative" : p.score >= 100 ? "bg-accent" : "bg-line-strong", k === i ? "opacity-100" : "opacity-40 group-hover:opacity-70")}
              style={{ height: `${Math.max(p.score, 3)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-secondary">
        <span>처음 커밋</span>
        <span>지금 · 시연 PR</span>
      </div>
      <p className="m-0 mt-4 text-xs text-secondary">커밋마다 그때의 src 를 지금 규칙으로 다시 쟀어요. 위젯을 새 시각 언어로 다시 그리기 전에는 위반이 많아 0점이고, 고친 뒤로 100점이에요. 마지막 막대는 시연 PR 이 들어왔을 때의 레포 점수예요.</p>
    </div>
  );
}

// ---------- 묶음 ----------

function Part({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="mt-12 border-t border-line pt-8 first:mt-0 first:border-t-0 first:pt-0">
      <div className="grid gap-x-12 gap-y-1 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)] @4xl:items-baseline">
        <h3 className="m-0 text-lg font-bold text-heading">{title}</h3>
        <p className="m-0 text-xs text-secondary">{note}</p>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function TeamInfra() {
  return (
    <div>
      <Part title="층 도식" note="규칙을 한 곳에 적으면 편집기, 에이전트, PR 이 모두 같은 것을 읽어요. 개인 편집에서 끝나던 Fettle 를 팀의 PR 까지 넓혔어요.">
        <LayerDiagram />
      </Part>
      <Part title="디자인 시스템 MCP 서버" note="에이전트가 파일을 뒤지지 않고 도구로 규칙, 토큰, 컴포넌트를 물어요. 값은 모두 소스에서 뽑아서 늘 최신이에요.">
        <McpTools />
      </Part>
      <section className="mt-12 grid gap-12 border-t border-line pt-8 @4xl:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="min-w-0">
          <CommentPreview />
        </div>
        <div className="min-w-0">
          <Trend />
          <p className="m-0 mt-4 border-l-2 border-line-strong pl-3 text-xs text-secondary">PR 마다 바뀐 파일을 검사하고 규칙별 표와 점수를 댓글로 남겨요. 위반이 새로 늘면 검사가 실패해요.</p>
        </div>
      </section>
    </div>
  );
}
