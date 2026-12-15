import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, EmptyMark } from "./icons";
import { useT } from "./i18n";
import { LangSwitch } from "./LangSwitch";
import { linkClick } from "./router";
import { entryHref, type Lane } from "./routes";

export type BenchAction = { label: string; onClick?: () => void; title?: string };

type BenchProps = {
  lane: Lane;
  /** 지금 단계(0부터). 없으면 첫 단계 */
  step?: number;
  /** 머리줄의 점수/이슈 자리. 없으면 길의 기본값 */
  stats?: [string, string][];
  /** 주 버튼. 없으면 눌리지 않는 자리표시 */
  action?: BenchAction;
  /** 판 셋의 속 전체. 없으면 빈 상태 */
  panes?: [ReactNode, ReactNode, ReactNode];
  /** 상태줄 가운데 항목. 없으면 길 이름 */
  status?: ReactNode;
  /** 좁은 화면에서 판 한 장을 밖에서 열고 싶을 때. n 이 바뀔 때마다 그 판으로 가요 */
  jump?: { pane: number; n: number };
};

/** 작업대 쉘: 머리줄 40, 3단 판, 상태줄 26. 판 속은 길마다 채워요 */
export function Bench({ lane, step = 0, stats = lane.stats, action, panes, status, jump }: BenchProps) {
  const t = useT();
  const [pane, setPane] = useState(0);
  const jumpPane = jump?.pane;
  const jumpN = jump?.n ?? 0;
  // 잠긴 주 버튼의 이유는 hover 가 아니라 화면 글자로 보여요(터치에는 hover 가 없어요)
  const why = action && !action.onClick ? action.title : undefined;
  useEffect(() => {
    if (jumpN > 0 && jumpPane !== undefined) setPane(jumpPane);
  }, [jumpN, jumpPane]);
  return (
    <div className="wb wb-bench" data-pane={pane}>
      <header className="wb-head">
        <a className="wb-logo" href={entryHref()} onClick={linkClick} aria-label={t("입구로 돌아가기", "Back to start")}>
          <img src="/brand/harness-mark.png" alt="" width={22} height={22} />
        </a>
        <a className="wb-btn is-ghost wb-lane" href={entryHref()} onClick={linkClick} title={t("입구로 돌아가기", "Back to start")}>
          <ChevronLeft />
          <span>{lane.title}</span>
        </a>
        <ol className="wb-steps" aria-label={t("진행 단계", "Progress")}>
          {lane.steps.map((s, i) => (
            <li key={s} className={i === step ? "is-now" : undefined} aria-current={i === step ? "step" : undefined}>
              <i>{i + 1}</i>
              {s}
            </li>
          ))}
        </ol>
        <span className="wb-sp" />
        <div className="wb-stats">
          {stats.map(([k, v]) => (
            <span className="wb-chip" key={k}>
              {k} <b>{v}</b>
            </span>
          ))}
        </div>
        {why ? (
          <span className="wb-why" id="wb-why">
            {why}
          </span>
        ) : null}
        <button type="button" className="wb-btn is-primary" disabled={!action?.onClick} title={why ? undefined : (action?.title ?? (action ? undefined : t("다음 단계에서 연결해요", "Coming in a later step")))} aria-describedby={why ? "wb-why" : undefined} onClick={action?.onClick}>
          {action?.label ?? lane.action}
        </button>
      </header>

      <main className="wb-main">
        {lane.panes.map((p, i) => (
          <section key={p.title} className="wb-panel" data-on={i === pane} aria-label={p.title}>
            {panes ? (
              panes[i]
            ) : (
              <>
                <h2 className="wb-ph">{p.title}</h2>
                <div className="wb-pb">
                  <div className="wb-well">
                    <div className="wb-empty">
                      <EmptyMark />
                      <b>{p.empty}</b>
                      <p>{p.hint}</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        ))}
      </main>

      <nav className="wb-dock" aria-label={t("판 전환", "Switch panel")}>
        {lane.panes.map((p, i) => (
          <button key={p.title} type="button" className={i === pane ? "is-on" : undefined} aria-pressed={i === pane} onClick={() => setPane(i)}>
            {p.title}
          </button>
        ))}
      </nav>

      <footer className="wb-status">
        {status ?? (
          <>
            <span className="wb-it">
              <i className="wb-dot" />
              {t("저장할 내용 없음", "Nothing to save")}
            </span>
            <span className="wb-it wb-sep">{lane.title}</span>
          </>
        )}
        <LangSwitch />
      </footer>
    </div>
  );
}
