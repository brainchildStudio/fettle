import { GROUP_LABEL, GROUP_LABEL_EN } from "../../../rules/rules.ts";
import { useLang, useT } from "../i18n";
import { pairOf, ruleOf, RULE_LIST, type Cfg, type Marked, type Report } from "./engine";

type Item = Marked["items"][number];

const plain = (s: string) => s.replace(/`/g, "");

function Empty({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="wl-empty">
      <b>{title}</b>
      <p>{hint}</p>
    </div>
  );
}

type DetailProps = { report: Report | null; marked: Marked | null; item: Item | null; stale: boolean; canUndo: boolean; onUndo: () => void; onPick: (i: number) => void; fix?: () => void; onManual?: () => void };

/** 고른 위반의 규칙 설명, 고치는 법, 전후 한 줄. 아래에 자동 수정 */
export function DetailPane({ report, marked, item, stale, canUndo, onUndo, onPick, fix, onManual }: DetailProps) {
  const t = useT();
  const lang = useLang();
  if (!report || !marked) return <Empty title={t("고를 위반이 없어요", "No violation selected")} hint={t("검사하면 어긴 규칙과 고치는 법을 여기에 보여 줘요", "Run a check to see the broken rule and how to fix it here")} />;
  const rule = item ? ruleOf(item.v.ruleId) : undefined;
  const pin = item ? marked.pins.find((p) => p.n === item.n) : undefined;
  const pair = item ? pairOf(report.text, item.v, lang === "en") : null;
  const left = report.violations.length - report.fixable;
  // 자동 수정이 잠긴 이유는 hover 가 아니라 버튼 아래 글자로 보여요
  const lock = fix ? null : stale ? t("코드를 고쳤다면 다시 검사해요", "If you edited the code, check again") : left === 0 ? t("고칠 위반이 없어요", "No violations to fix") : t("남은 위반은 직접 고쳐야 해요", "The rest need a manual fix");
  const byHand = !fix && !stale && left > 0 && onManual;
  return (
    <div className="ck-detail">
      <div className="ck-scroll">
        {item && rule && pair ? (
          <div className="ck-d" data-stale={stale}>
            <h2 className="ck-dh">
              <span className="ck-pn" data-sev={item.v.severity}>
                {item.n}
              </span>
              {t(rule.title, rule.titleEn)}
            </h2>
            <p className="ck-ds tabular">
              {t(GROUP_LABEL[rule.group], GROUP_LABEL_EN[rule.group])} · {t(`${item.v.line}줄`, `L${item.v.line}`)}
            </p>
            <dl className="ck-dl">
              <dt>{t("규칙", "Rule")}</dt>
              <dd>
                <span className="ck-mono">{rule.id}</span>
              </dd>
              <dt>{t("등급", "Level")}</dt>
              <dd className={item.v.severity === "error" ? "is-bad" : undefined}>{item.v.severity === "error" ? t("오류", "Error") : t("주의", "Warning")}</dd>
              <dt>{t("수정", "Fix")}</dt>
              <dd className={item.v.fix ? "is-good" : undefined}>{item.v.fix ? t("자동 수정 가능", "Auto-fixable") : t("직접 고치기", "By hand")}</dd>
            </dl>
            <h3>{t("무엇이 문제인가요", "What is wrong")}</h3>
            <p className="ck-p">{t(item.v.message, item.v.messageEn ?? item.v.message)}</p>
            <h3>{t("고치는 법", "How to fix")}</h3>
            <p className="ck-p">{t(item.v.how, item.v.howEn ?? item.v.how)}</p>
            <h3>{t("왜 지켜요", "Why it matters")}</h3>
            <p className="ck-p ck-why">{plain(t(rule.why, rule.whyEn))}</p>
            <div className="ck-cb" data-kind="bad">
              <div className="ck-cb-h">
                <b>{pair.real ? t("고치기 전", "Before the fix") : t("어긴 코드", "Violating code")}</b>
                <span className="tabular">{t(`${item.v.line}줄`, `L${item.v.line}`)}</span>
              </div>
              <pre>{pair.before}</pre>
            </div>
            <div className="ck-cb" data-kind="good">
              <div className="ck-cb-h">
                <b>{pair.real ? t("자동 수정 뒤", "After the fix") : t("이렇게 써요", "Write it like this")}</b>
              </div>
              <pre>{pair.after}</pre>
            </div>
            {pin && pin.ids.length > 1 ? (
              <>
                <h3 className="tabular">{t(`같은 자리의 위반 ${pin.ids.length}건`, `${pin.ids.length} violations at the same spot`)}</h3>
                <ul className="wl-list-plain">
                  {pin.ids.map((i) => (
                    <li key={i}>
                      <button type="button" className="ck-mini" aria-pressed={marked.items[i].id === item.id} onClick={() => onPick(i)}>
                        <span className="ck-pn" data-sev={marked.items[i].v.severity}>
                          {marked.items[i].n}
                        </span>
                        {(() => { const r = ruleOf(marked.items[i].v.ruleId); return r ? t(r.title, r.titleEn) : ""; })()}
                        <span className="wl-n tabular">{t(`${marked.items[i].v.line}줄`, `L${marked.items[i].v.line}`)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        ) : (
          <Empty title={t("어긴 곳이 없어요", "No violations")} hint={t("켜 둔 규칙을 모두 지켰어요", "Every enabled rule is followed")} />
        )}
      </div>
      <div className="ck-foot">
        {byHand ? (
          <button type="button" className="wb-btn ck-fixbtn" onClick={onManual}>
            {t(`직접 고치기 ${left}건`, `Fix ${left} by hand`)}
          </button>
        ) : null}
        <button type="button" className="wb-btn is-primary ck-fixbtn" disabled={!fix} onClick={fix} aria-describedby={lock ? "ck-lock" : undefined}>
          {t("자동 수정", "Auto fix")}{report.fixable ? t(` ${report.fixable}건`, ` ${report.fixable}`) : ""}
        </button>
        {lock ? (
          <p className="wl-muted ck-lock" id="ck-lock">
            {lock}
          </p>
        ) : null}
        {canUndo ? (
          <button type="button" className="wb-btn ck-undo" onClick={onUndo}>
            {t("고치기 전으로", "Revert fix")}
          </button>
        ) : null}
      </div>
    </div>
  );
}


/** 규칙 12개. 켜고 끄고, 문구 어조를 골라요 */
export function RulesPane({ cfg, onCfg, report }: { cfg: Cfg; onCfg: (c: Cfg) => void; report: Report | null }) {
  const t = useT();
  const TONES: { value: Cfg["tone"]; label: string }[] = [
    { value: "haeyo", label: t("해요체", "Haeyo (polite)") },
    { value: "hapsyo", label: t("합쇼체", "Hapsyo (formal)") },
  ];
  const groups = [...new Set(RULE_LIST.map((r) => r.group))];
  const count = (id: string) => report?.violations.filter((v) => v.ruleId === id).length ?? 0;
  const on = RULE_LIST.length - cfg.off.length;
  return (
    <div className="wl-pad ck-rules">
      <div className="wl-line">
        <b>{t("문구 어조", "Copy tone")}</b>
        <div className="wl-seg" role="radiogroup" aria-label={t("문구 어조", "Copy tone")}>
          {TONES.map((o) => (
            <button key={o.value} type="button" role="radio" aria-checked={cfg.tone === o.value} onClick={() => onCfg({ ...cfg, tone: o.value })}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <p className="wl-muted tabular">
        {t(`켜진 규칙 ${on}개, 전체 ${RULE_LIST.length}개`, `${on} of ${RULE_LIST.length} rules on`)}
      </p>
      {groups.map((g) => (
        <section key={g} aria-label={t(GROUP_LABEL[g], GROUP_LABEL_EN[g])} className="wl-rg">
          <h3>{t(GROUP_LABEL[g], GROUP_LABEL_EN[g])}</h3>
          <ul className="wl-list-plain">
            {RULE_LIST.filter((r) => r.group === g).map((r) => {
              const off = cfg.off.includes(r.id);
              const idle = (r.id === "copy/hapsyo" && cfg.tone === "haeyo") || (r.id === "copy/haeyo" && cfg.tone === "hapsyo");
              const n = count(r.id);
              return (
                <li key={r.id} className="ck-rule" data-idle={idle} title={plain(t(r.summary, r.summaryEn))}>
                  <button type="button" role="switch" aria-checked={!off} aria-label={t(`${r.title} 켜기`, `Turn on ${r.titleEn}`)} className="ck-sw" onClick={() => onCfg({ ...cfg, off: off ? cfg.off.filter((x) => x !== r.id) : [...cfg.off, r.id] })} />
                  <span className="ck-rule-t">
                    {t(r.title, r.titleEn)}
                    <i>{idle ? (r.id === "copy/hapsyo" ? t("합쇼체를 고르면 켜져요", "On when Hapsyo is picked") : t("해요체를 고르면 켜져요", "On when Haeyo is picked")) : r.id}</i>
                  </span>
                  <span className="ck-res tabular" data-k={report && !off && !idle ? (n ? "bad" : "pass") : undefined}>{report && !off && !idle ? (n ? t(`${n}건`, `${n}`) : t("통과", "Pass")) : ""}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
