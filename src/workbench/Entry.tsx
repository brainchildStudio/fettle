import "./entry.css";
import { LaneIcon } from "./icons";
import { useLang, useT } from "./i18n";
import { LangToggle } from "./LangSwitch";
import { linkClick } from "./router";
import { LANES, entryHref, laneHref, laneText } from "./routes";

/** 머리줄 메뉴. Bench 의 MENU 와 같은 순서예요 */
const MENU = [
  { id: "entry", ko: "입구", en: "Start" },
  { id: "check", ko: "점검", en: "Check" },
  { id: "style", ko: "스타일", en: "Style" },
  { id: "library", ko: "라이브러리", en: "Library" },
  { id: "install", ko: "설치", en: "Install" },
] as const;

function Arrow() {
  return (
    <svg className="en-go" width={16} height={16} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  );
}

/** 입구: 할 일을 고르는 화면. 고르면 그 길의 작업대로 가요 */
export function Entry() {
  const t = useT();
  const lang = useLang();
  return (
    <div className="wb wb-bench" data-lane="entry">
      <header className="wb-head">
        <a className="wb-logo" href={entryHref()} onClick={linkClick} aria-label={t("입구로 돌아가기", "Back to start")}>
          <span className="wb-logo-chip">
            <img src="/brand/fettle-mark.png" alt="" width={18} height={18} />
          </span>
          fettle
        </a>
        <nav className="wb-menu" aria-label={t("화면", "Screens")}>
          {MENU.map((m) => (
            <a key={m.id} href={m.id === "entry" ? entryHref() : laneHref(m.id)} onClick={linkClick} aria-current={m.id === "entry" ? "page" : undefined}>
              {t(m.ko, m.en)}
            </a>
          ))}
        </nav>
        <div className="wb-hr">
          <LangToggle />
        </div>
      </header>
      <div className="wb-canvas">
        <main className="en-body">
          <div className="en-wrap">
            <div className="en-hd">
              <h1>{t("어떤 일부터 할까요?", "Where do you want to start?")}</h1>
              <p>{t("화면 규칙을 시스템이 지키게 하고, AI는 그 안에서 화면을 만들어요.", "The system keeps the design rules, and AI builds screens inside them.")}</p>
            </div>
            <ul className="en-paths">
              {LANES.map((base) => {
                const lane = laneText(base, lang);
                return (
                  <li key={lane.id}>
                    <a className="en-path" href={laneHref(lane.id)} onClick={linkClick}>
                      <span className="en-ic">
                        <LaneIcon id={lane.id} />
                      </span>
                      <span className="en-tx">
                        <b>{lane.title}</b>
                        <small>{lane.blurb}</small>
                      </span>
                      <ol className="en-trail" aria-label={t("진행 단계", "Progress")}>
                        {lane.steps.map((s, i) => (
                          <li key={s}>
                            <i>{i + 1}</i>
                            {s}
                          </li>
                        ))}
                      </ol>
                      <Arrow />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </main>
      </div>
    </div>
  );
}
