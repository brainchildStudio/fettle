import { Fragment, useEffect, useState, type ReactNode } from "react";
import { RULES } from "../../../rules/rules.ts";
import { Bench } from "../Bench";
import { CheckIcon, CopyIcon, DownloadIcon } from "../library/icons";
import { linkClick } from "../router";
import { laneHref, type Lane } from "../routes";
import { DOCS_URL, STARTER_FILES, STARTER_ZIP, STEPS, fmtSize, roleOf, stepOf } from "./steps";
import { useLang, useT, type T } from "../i18n";
import "./install.css";

const KEY = "fettle.install.done";
const OLD_KEY = "harness.install.done"; // 이름 바꾸기 전 저장값도 읽어요
type Tab = "files" | "rules";
const tabsOf = (t: T): { value: Tab; label: string }[] => [
  { value: "files", label: t("깔리는 것", "Installed") },
  { value: "rules", label: `${t("규칙", "Rules")} ${RULES.length}` },
];

function loadDone(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && STEPS.some((s) => s.id === x)) : [];
  } catch {
    return [];
  }
}

const DownIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 2.5v7.5M4.8 7.2 8 10.4l3.2-3.2M3 13h10" />
  </svg>
);
const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8h10M9 4l4 4-4 4" />
  </svg>
);

const plain = (s: string) => s.replace(/`/g, "");

/** `백틱` 으로 감싼 곳을 코드 글자로 */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((t, i) => (i % 2 ? <code key={i}>{t}</code> : <Fragment key={i}>{t}</Fragment>))}
    </>
  );
}

function downloadStarter() {
  const a = document.createElement("a");
  a.href = STARTER_ZIP;
  a.download = "fettle-starter.zip";
  a.click();
}

/** 내 프로젝트에 설치 작업대. 단계마다 명령을 크게 보여 주고, 끝낸 단계는 브라우저에 남겨요 */
export function InstallBench({ lane }: { lane: Lane }) {
  const t = useT();
  const [now, setNow] = useState(0);
  const [done, setDone] = useState<string[]>(loadDone);
  const [tab, setTab] = useState<Tab>("files");
  const [jump, setJump] = useState({ pane: 1, n: 0 });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(done));
    } catch {
      /* 저장이 막힌 브라우저면 이번 방문 동안만 기억해요 */
    }
  }, [done]);

  const toggle = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const pick = (i: number) => {
    setNow(i);
    setJump((j) => ({ pane: 1, n: j.n + 1 }));
  };
  const step = now === 0 ? 0 : now < 3 ? 1 : 2;

  const status = (
    <>
      <span className="wb-it">
        <i className="wb-dot" />
        {t("저장됨", "Saved")}
      </span>
      <span className="wb-it wb-sep tabular">
        {t("완료", "Done")} {done.length}/{STEPS.length}
      </span>
    </>
  );

  return (
    <Bench
      lane={lane}
      step={step}
      stats={[[t("완료", "Done"), `${done.length}/${STEPS.length}`]]}
      action={{ label: t("스타터 받기", "Get starter"), onClick: downloadStarter, title: t("fettle-starter.zip 내려받기", "Download fettle-starter.zip"), icon: <DownloadIcon /> }}
      jump={jump}
      status={status}
      panes={[
        <StepList key="l" now={now} done={done} onPick={pick} />,
        <StepDetail key="c" now={now} done={done.includes(STEPS[now].id)} onToggle={() => toggle(STEPS[now].id)} onNext={() => pick(Math.min(STEPS.length - 1, now + 1))} />,
        <Right key="r" tab={tab} onTab={setTab} />,
      ]}
    />
  );
}

function StepList({ now, done, onPick }: { now: number; done: string[]; onPick: (i: number) => void }) {
  const t = useT();
  const lang = useLang();
  return (
    <ol className="in-rail" aria-label={t("설치 단계", "Install steps")}>
      {STEPS.map((raw, i) => {
        const s = stepOf(raw, lang);
        const ok = done.includes(s.id);
        return (
          <li key={s.id}>
            <button type="button" className="in-stp" aria-current={i === now ? "step" : undefined} data-done={ok} onClick={() => onPick(i)}>
              <span className="in-stp-top">
                <span className="in-no tabular" aria-hidden="true">
                  {ok ? <CheckIcon /> : i + 1}
                </span>
                <span className="in-tt">{s.title}</span>
                {s.optional ? <span className="in-opt">{t("선택", "Optional")}</span> : null}
              </span>
              <small>{s.short}</small>
              {ok ? <span className="in-sr">{t("완료", "done")}</span> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function CodeBlock({ file, text }: { file: string; text: string }) {
  const tr = useT();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const h = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(h);
  }, [copied]);
  const copy = () => {
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
  };
  return (
    <figure className="in-code">
      <figcaption>
        <span>{file}</span>
        <button type="button" className="wb-btn is-ghost" onClick={copy} aria-label={`${file} ${tr("명령 복사", "copy command")}`}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? tr("복사했어요", "Copied") : tr("복사", "Copy")}
        </button>
      </figcaption>
      <pre tabIndex={0} aria-label={`${file} ${tr("명령", "command")}`}>
        {text}
      </pre>
    </figure>
  );
}

function StepDetail({ now, done, onToggle, onNext }: { now: number; done: boolean; onToggle: () => void; onNext: () => void }) {
  const t = useT();
  const lang = useLang();
  const s = stepOf(STEPS[now], lang);
  const last = now === STEPS.length - 1;
  let extra: ReactNode = null;
  if (s.id === "get") {
    extra = (
      <a className="in-file" href={STARTER_ZIP} download>
        <DownIcon />
        <span className="in-ft">
          <b>fettle-starter.zip</b>
          <small className="tabular">{STARTER_FILES.length}{t("개 파일 · 내려받기", " files · Download")}</small>
        </span>
        <ArrowIcon />
      </a>
    );
  } else if (s.id === "check") {
    extra = (
      <a className="in-link" href={laneHref("check")} onClick={linkClick}>
        <span className="in-ft">
          <b>{t("규칙으로 검사해 보기", "Try the check")}</b>
          <small>{t("내 코드를 붙여 넣으면 이 사이트에서도 같은 규칙으로 검사해요", "Paste your code and this site checks it with the same rules")}</small>
        </span>
        <ArrowIcon />
      </a>
    );
  }
  return (
    <div className="in-guide">
      <div className="in-detail">
        <p className="in-kick tabular">
          {now + 1} / {STEPS.length}
          {s.optional ? ` · ${t("선택", "Optional")}` : ""}
        </p>
        <h2 className="in-h">{s.title}</h2>
        {s.body.map((p, i) => (
          <p key={i} className="in-p">
            <Rich text={p} />
          </p>
        ))}
        {s.code?.map((c) => (
          <CodeBlock key={c.file} {...c} />
        ))}
        {s.note ? (
          <p className="in-note">
            <Rich text={s.note} />
          </p>
        ) : null}
        {extra}
        <div className="in-foot">
          <button type="button" className="wb-btn" role="checkbox" aria-checked={done} onClick={onToggle}>
            <CheckIcon />
            {done ? t("완료했어요", "Done") : t("완료로 표시", "Mark as done")}
          </button>
          {last ? (
            <a className="wb-btn is-ghost" href={DOCS_URL} target="_blank" rel="noreferrer">
              {t("설치 문서 열기", "Open install docs")}
            </a>
          ) : (
            <button type="button" className="wb-btn is-ghost" onClick={onNext}>
              {t("다음 단계", "Next step")}
            </button>
          )}
          <span className="in-hint">{t("끝낸 단계는 이 브라우저에 남아요", "Finished steps stay in this browser")}</span>
        </div>
      </div>
    </div>
  );
}

function Right({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const t = useT();
  const id = "in-tabs";
  return (
    <>
      <div className="in-tabhead">
        <div className="in-tabs" role="tablist" aria-label={t("설치 안내", "Install guide")}>
          {tabsOf(t).map((x) => (
            <button key={x.value} type="button" role="tab" id={`${id}-${x.value}`} aria-selected={tab === x.value} aria-controls={`${id}-p`} tabIndex={tab === x.value ? 0 : -1} onClick={() => onTab(x.value)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="in-tabbody" role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-${tab}`}>
        {tab === "files" ? <Files /> : <RuleList />}
      </div>
      <p className="in-doc">
        {t("자세한 순서는", "Full steps are in the")}{" "}
        <a href={DOCS_URL} target="_blank" rel="noreferrer">
          {t("스튜디오 문서", "studio docs")}
        </a>
        {t("에 있어요.", ".")}
      </p>
    </>
  );
}

function Files() {
  const t = useT();
  const lang = useLang();
  return (
    <>
      <div className="in-sh">
        <span>{t("스타터 안 파일", "Files in the starter")}</span>
        <span className="tabular">{STARTER_FILES.length}{t("개", "")}</span>
      </div>
      <ul>
        {STARTER_FILES.map((f) => (
          <li key={f.path} className="in-item">
            <span className="in-item-h">
              <code>{f.path}</code>
              <span className="in-sz tabular">{fmtSize(f.size)}</span>
            </span>
            <small>{roleOf(f, lang)}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

function RuleList() {
  const t = useT();
  return (
    <>
      <div className="in-sh">
        <span>{t("검사하는 규칙", "Rules checked")}</span>
        <span className="tabular">{RULES.length}{t("개", "")}</span>
      </div>
      <ul>
        {RULES.map((r) => (
          <li key={r.id} className="in-item">
            <span className="in-item-h">
              <b className="in-rt">{r.title}</b>
            </span>
            <small>{plain(r.summary)}</small>
          </li>
        ))}
      </ul>
    </>
  );
}
