import type { CSSProperties } from "react";
import { EmptyMark } from "../icons";
import { CheckIcon } from "../library/icons";
import { useT } from "../i18n";
import { byRule, type Marked, type Report } from "./engine";

type Props = { report: Report | null; marked: Marked | null; sel: number; stale: boolean; onSel: (i: number) => void };

/** 왼쪽 상자 「위반 목록」: 맨 위에 큰 점수와 규칙별 분포 막대, 아래에 규칙별 묶음 */
export function ListPane({ report, marked, sel, stale, onSel }: Props) {
  const t = useT();
  if (!report || !marked) {
    return (
      <>
        <h2 className="wb-ph">{t("위반 목록", "Violations")}</h2>
        <div className="wb-pb">
          <div className="wb-well">
            <div className="wb-empty">
              <EmptyMark />
              <b>{t("검사한 코드가 없어요", "No code checked yet")}</b>
              <p>{t("코드를 붙여 넣고 검사하면 어긴 곳을 규칙별로 모아 보여 줘요", "Paste code and run a check to see violations grouped by rule")}</p>
            </div>
          </div>
        </div>
      </>
    );
  }
  const groups = byRule(marked);
  const curRule = sel >= 0 ? marked.items[sel]?.v.ruleId : undefined;
  return (
    <>
      <div className="ck-hero" data-stale={stale}>
        <div className="ck-lab">
          <span>{t("점수", "Score")}</span>
          <span className="ck-lab-r">{t("규칙별 위반 분포", "Violations by rule")}</span>
        </div>
        <div className="ck-big tabular">
          {report.score}
          <small>/ 100</small>
        </div>
        <div className="ck-meter" role="group" aria-label={t("규칙별 위반 분포", "Violations by rule")}>
          {groups.map((g) => (
            <button key={g.rule.id} type="button" style={{ "--w": g.items.length } as CSSProperties} aria-pressed={g.rule.id === curRule} aria-label={t(`${g.rule.title} ${g.items.length}건`, `${g.rule.titleEn} ${g.items.length}`)} onClick={() => onSel(g.items[0].id)} />
          ))}
        </div>
        <div className="ck-cap tabular">
          <span>
            {t("위반", "Violations")}
            <b>{report.violations.length}</b>
          </span>
          <span>
            {t("오류", "Errors")}
            <b>{report.errors}</b>
          </span>
          <span>
            {t("주의", "Warnings")}
            <b>{report.warnings}</b>
          </span>
          <span className="ck-cap-ok">{t(`자동 수정 가능 ${report.fixable}건`, `${report.fixable} auto-fixable`)}</span>
        </div>
      </div>
      <h2 className="ck-lh">
        {t("위반 목록", "Violations")}
        <span className="tabular">{report.violations.length}</span>
      </h2>
      {report.violations.length === 0 ? (
        <div className="wl-empty">
          <b>{t("어긴 곳이 없어요", "No violations")}</b>
          <p>{t("켜 둔 규칙을 모두 지켰어요", "Every enabled rule is followed")}</p>
        </div>
      ) : (
        <div className="ck-groups" data-stale={stale}>
          {groups.map((g) => (
            <section key={g.rule.id} aria-label={t(g.rule.title, g.rule.titleEn)}>
              <h3 className="ck-gh" data-on={g.rule.id === curRule}>
                <span>{t(g.rule.title, g.rule.titleEn)}</span>
                <i className="tabular">{g.items.length}</i>
              </h3>
              <ul>
                {g.items.map((x) => (
                  <li key={x.id}>
                    <button type="button" className="ck-row" aria-pressed={x.id === sel} onClick={() => onSel(x.id)}>
                      <span className="ck-pn" data-sev={x.v.severity}>
                        {x.n}
                      </span>
                      <span className="ck-ln tabular">{t(`${x.v.line}줄`, `L${x.v.line}`)}</span>
                      <span className="ck-sn">{x.v.snippet}</span>
                      {x.v.fix ? (
                        <span className="ck-auto" title={t("자동 수정 가능", "Auto-fixable")} role="img" aria-label={t("자동 수정 가능", "Auto-fixable")}>
                          <CheckIcon />
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
