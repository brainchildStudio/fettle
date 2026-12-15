import type { ReactNode } from "react";
import { ArrowRight16Regular } from "@fluentui/react-icons";
import { cn } from "@/ui/cn";
import { APPS } from "./apps.generated";
import { HARNESS } from "./data.generated";
import { INFRA } from "./infra.generated";
import { AiFlow } from "./AiFlow";
import { AppResults } from "./AppResults";
import { BeforeAfter } from "./BeforeAfter";
import { LiveContrast } from "./LiveContrast";
import { Scoreboard } from "./Scoreboard";
import { TeamInfra } from "./TeamInfra";
import "./harness.css";

export const HARNESS_SECTIONS = [
  { slug: "compare", label: "전후 비교" },
  { slug: "contrast", label: "실시간 대비" },
  { slug: "board", label: "점수판" },
  { slug: "apps", label: "실제 앱 적용" },
  { slug: "flow", label: "AI 로 화면 만들기" },
  { slug: "infra", label: "팀 인프라" },
] as const;
export type HarnessSection = (typeof HARNESS_SECTIONS)[number]["slug"];

const NOTE: Record<HarnessSection, string> = {
  compare: "일부러 규칙을 어긴 송금 확인 화면이에요. 점 하나가 위반이 걸린 요소 하나이고, 단계를 누르면 그 화면을 크게 봐요.",
  contrast: "글자 밝기를 움직여 대비를 깨 보세요. 규칙이 바로 위반을 알리고, 엔진 보정을 켜면 색상은 두고 밝기만 밀어 기준을 맞춰요.",
  board: `이 레포의 코드를 규칙 ${HARNESS.rules.length}개로 검사한 결과예요. M0 때 처음 잰 값에서 지금까지, 고친 기록을 함께 남겼어요.`,
  apps: "이미 출시한 두 앱에 같은 검사기를 앱 설정만 바꿔 돌렸어요. 위반은 자동 수정, 직접 고침, 예외로 나뉘고, 예외는 이유를 주석으로 적고 따로 세요.",
  flow: "규칙을 한 번 적으면 사람, AI, 검사기가 같은 것을 읽어요. AI 가 어기면 훅이 바로 돌려보내요.",
  infra: "혼자 쓰던 Fettle 를 팀 전체가 쓰는 층으로 넓혔어요. 규칙 원천에서 MCP 와 PR 검사까지 같은 규칙을 읽어요.",
};
const BODY: Record<HarnessSection, () => ReactNode> = {
  compare: () => <BeforeAfter />,
  contrast: () => <LiveContrast />,
  board: () => <Scoreboard />,
  apps: () => <AppResults />,
  flow: () => <AiFlow />,
  infra: () => <TeamInfra />,
};

const FIX = HARNESS.fixture;
const B = HARNESS.board;
const APP_BEFORE = APPS.reduce((s, a) => s + a.before, 0);
const APP_AFTER = APPS.reduce((s, a) => s + a.after, 0);

/** 전체 보기 첫머리. 여섯 섹션의 결과를 숫자 한 줄로 먼저 보여 줘요. 칸을 누르면 그 숫자가 나온 섹션으로 가요 */
function Ledger({ onSection }: { onSection?: (slug: HarnessSection) => void }) {
  const cells: { go: HarnessSection; label: string; from?: number; to: number; unit: string; note: string }[] = [
    { go: "flow", label: "규칙", to: HARNESS.rules.length, unit: "개", note: "한 곳에 적고 모두가 읽어요" },
    { go: "compare", label: "시연 화면", from: FIX.before.violations.length, to: 0, unit: "건", note: `자동 수정 뒤 ${FIX.after.violations.length}건, 손질 뒤 0건` },
    { go: "board", label: "이 레포", from: B.baselineTotal, to: B.nowTotal, unit: "건", note: `파일 ${B.srcFiles}개를 검사했어요` },
    { go: "apps", label: `출시한 앱 ${APPS.length}개`, from: APP_BEFORE, to: APP_AFTER, unit: "건", note: APPS.map((a) => a.label).join(", ") },
    { go: "infra", label: "PR 검사", to: INFRA.comment.visualShots, unit: "장", note: "PR 마다 화면을 기준과 견줘요" },
  ];
  return (
    <dl aria-label="Fettle 결과 요약" className="m-0 grid grid-cols-2 gap-x-4 gap-y-6 @2xl:grid-cols-3 @4xl:grid-cols-5 @4xl:gap-x-0">
      {cells.map((c, i) => (
        <div key={c.label} className={cn("group relative min-w-0 @4xl:px-5", i === 0 ? "@4xl:pl-0" : "@4xl:border-l @4xl:border-line", i === cells.length - 1 && "@4xl:pr-0")}>
          <dt className={cn("sc-eyebrow flex items-center justify-between gap-2", onSection && "transition-colors duration-mid group-hover:text-accent-text")}>
            {c.label}
            {onSection ? <ArrowRight16Regular aria-hidden className="shrink-0 transition-transform duration-mid group-hover:translate-x-1 motion-reduce:transition-none" /> : null}
          </dt>
          <dd className="m-0 mt-3 flex flex-wrap items-baseline gap-x-2 text-heading">
            {c.from === undefined ? null : (
              <>
                <span className="text-[18px] font-semibold tabular text-tertiary">{c.from.toLocaleString("ko-KR")}</span>
                <span aria-hidden className="text-base text-tertiary">
                  →
                </span>
                <span className="sr-only">에서</span>
              </>
            )}
            <span className="num-md tabular">{c.to.toLocaleString("ko-KR")}</span>
            <span className="text-base font-semibold">{c.unit}</span>
          </dd>
          <dd className="m-0 mt-2 text-xs text-secondary">{c.note}</dd>
          {onSection ? (
            <dd className="m-0">
              <button type="button" onClick={() => onSection(c.go)} aria-label={`${HARNESS_SECTIONS.find((s) => s.slug === c.go)?.label} 섹션`} className="absolute -inset-y-2 inset-x-0 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function Chapter({ no, slug, title, first, children }: { no: number; slug: HarnessSection; title: string; first: boolean; children: ReactNode }) {
  const id = `hx-${slug}`;
  return (
    <section aria-labelledby={id} className={cn(!first && "mt-12 border-t border-line pt-8 @4xl:mt-16 @4xl:pt-12")}>
      <header className="grid items-end gap-x-12 gap-y-3 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <div className="min-w-0">
          <p className="sc-eyebrow tabular">
            {String(no).padStart(2, "0")} / {String(HARNESS_SECTIONS.length).padStart(2, "0")} · {slug}
          </p>
          <h2 id={id} className="m-0 mt-2 text-[22px] leading-tight font-bold tracking-[-0.02em] text-heading @4xl:text-[28px]">
            {title}
          </h2>
        </div>
        <p className="m-0 text-base text-secondary">{NOTE[slug]}</p>
      </header>
      <div className="mt-8">{children}</div>
    </section>
  );
}

export function Fettle({ section, onSection }: { section: string; onSection?: (slug: HarnessSection) => void }) {
  const all = section === "all";
  const list = HARNESS_SECTIONS.filter((s) => all || s.slug === section);
  return (
    <div className="hx">
      <div className="@4xl:p-2">
        {all ? (
          <div className="mb-10 border-b border-line pb-8 @4xl:mb-12">
            <Ledger onSection={onSection} />
          </div>
        ) : null}
        {list.map((s, i) => (
          <Chapter key={s.slug} no={HARNESS_SECTIONS.findIndex((x) => x.slug === s.slug) + 1} slug={s.slug} title={s.label} first={i === 0}>
            {BODY[s.slug]()}
          </Chapter>
        ))}
      </div>
    </div>
  );
}
