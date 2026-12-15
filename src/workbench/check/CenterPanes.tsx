import { useEffect, useRef, type ReactNode } from "react";
import { highlight } from "@/showcase/CodeBlock";
import { useT } from "../i18n";
import { TabBar } from "../library/TabBar";
import { spanOf, type Marked, type Report } from "./engine";

type Tabs = { value: "screen" | "code"; label: string }[];

/** 결과 보기의 판 머리: 화면 · 코드 탭과 아래 도구줄 */
export function ResultHead({ rid, tabs, tab, onTab, screenOk, onEdit, onFinal, finalOpen }: { rid: string; tabs: Tabs; tab: "screen" | "code"; onTab: (t: "screen" | "code") => void; screenOk: boolean; onEdit: () => void; onFinal: () => void; finalOpen: boolean }) {
  const t = useT();
  return (
    <>
      <TabBar label={t("검사한 코드", "Checked code")} id={rid} tabs={screenOk ? tabs : tabs.filter((t) => t.value === "code")} value={tab} onChange={onTab} />
      <div className="ck-bar">
        <button type="button" className="wl-tool" onClick={onEdit}>
          {t("코드 편집", "Edit code")}
        </button>
        <button type="button" className="wl-tool" onClick={onFinal} disabled={finalOpen}>
          {t("고친 예시 검사", "Check fixed example")}
        </button>
        {screenOk ? null : <span className="wl-muted">{t("화면은 예시 코드에서만 그려요", "The screen is drawn for example code only")}</span>}
      </div>
    </>
  );
}

type EditorProps = { text: string; onText: (t: string) => void; name: string; lines: number; onExample: () => void; onFinal: () => void; onClear: () => void; onBack?: () => void; stale: boolean };

/** 첫 상태: 큰 코드 입력칸. 줄 번호 칸은 입력칸을 따라 굴러요 */
export function EditorPane({ text, onText, name, lines, onExample, onFinal, onClear, onBack, stale }: EditorProps) {
  const t = useT();
  const gutter = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const sync = () => {
    if (gutter.current && area.current) gutter.current.scrollTop = area.current.scrollTop;
  };
  useEffect(sync, [text]);
  // 넓은 화면에서만 바로 붙여 넣게 입력칸에 커서를 둬요. 모바일은 키보드가 바로 뜨지 않게 건너뛰어요
  useEffect(() => {
    if (window.matchMedia?.("(min-width: 761px) and (pointer: fine)").matches) area.current?.focus();
  }, []);
  const count = Math.max(1, lines);
  return (
    <>
      <h2 className="wb-ph">
        {t("붙여 넣기", "Paste")}
        <span className="wl-ph-sub">
          <b>{name}</b>
          {lines > 0 ? <i>{t(`${lines}줄`, `${lines} lines`)}</i> : null}
        </span>
      </h2>
      <div className="ck-bar">
        <button type="button" className="wl-tool" onClick={onExample}>
          {t("예시 불러오기", "Load example")}
        </button>
        <button type="button" className="wl-tool" onClick={onFinal}>
          {t("고친 예시 검사", "Check fixed example")}
        </button>
        <button type="button" className="wl-tool" onClick={onClear} disabled={!text}>
          {t("비우기", "Clear")}
        </button>
        {onBack ? (
          <button type="button" className="wl-tool" onClick={onBack} disabled={stale}>
            {t("검사 결과 보기", "View results")}
          </button>
        ) : null}
        <span className="wl-sp" />
        <span className="wl-muted">tsx, html</span>
      </div>
      <div className="wb-pb">
        <div className="wb-well ck-editor">
          <div className="ck-gutter" ref={gutter} aria-hidden>
            {Array.from({ length: count }, (_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <textarea ref={area} className="ck-input" value={text} onChange={(e) => onText(e.target.value)} onScroll={sync} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label={t("검사할 코드", "Code to check")} placeholder={t("여기에 tsx 나 html 코드를 붙여 넣어요\n예시로 검사를 누르면 규칙을 일부러 어긴 송금 확인 화면을 바로 검사해요", "Paste tsx or html code here\nCheck example runs a transfer confirmation screen that breaks the rules on purpose")} />
        </div>
      </div>
    </>
  );
}

/** 코드 탭: 위반 줄에 밑줄과 번호 */
export function CodePane({ report, marked, sel, onSel }: { report: Report; marked: Marked; sel: number; onSel: (i: number) => void }) {
  const t = useT();
  const srcLines = report.text.replace(/\n$/, "").split("\n");
  const root = useRef<HTMLPreElement>(null);
  const byLine = new Map<number, typeof marked.items>();
  for (const x of marked.items) byLine.set(x.v.line, [...(byLine.get(x.v.line) ?? []), x]);
  const selLine = sel >= 0 ? marked.items[sel]?.v.line : undefined;
  useEffect(() => {
    if (selLine === undefined) return;
    root.current?.querySelector<HTMLElement>(`[data-ln="${selLine}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selLine]);
  return (
    <div className="wb-pb ck-code-pb">
      <pre className="wl-code ck-code" ref={root} tabIndex={0} aria-label={t("검사한 코드", "Checked code")}>
        {srcLines.map((text, i) => {
          const ln = i + 1;
          const hits = byLine.get(ln) ?? [];
          const spans = hits.map((h) => ({ h, r: spanOf(text, h.v) })).sort((a, b) => a.r[0] - b.r[0]);
          const parts: ReactNode[] = [];
          let at = 0;
          for (const { h, r } of spans) {
            if (r[0] < at) continue;
            if (r[0] > at) parts.push(<span key={`p${at}`}>{highlight(text.slice(at, r[0]))}</span>);
            parts.push(
              <span key={`u${r[0]}`} className="ck-u" data-sev={h.v.severity} data-on={h.id === sel}>
                {highlight(text.slice(r[0], r[1])) || " "}
              </span>,
            );
            at = r[1];
          }
          parts.push(<span key="rest">{highlight(text.slice(at)) || " "}</span>);
          return (
            <div key={ln} className="wl-code-l ck-line" data-ln={ln} data-bad={hits.length > 0} data-on={selLine === ln}>
              <span className="wl-code-n">{ln}</span>
              <span className="ck-src">{parts}</span>
              <span className="ck-marks">
                {hits.map((h) => (
                  <button key={h.id} type="button" className="ck-n" data-sev={h.v.severity} data-on={h.id === sel} onClick={() => onSel(h.id)} aria-label={t(`${h.n}번 위반, ${ln}줄`, `Violation ${h.n}, line ${ln}`)}>
                    {h.n}
                  </button>
                ))}
              </span>
            </div>
          );
        })}
      </pre>
    </div>
  );
}
