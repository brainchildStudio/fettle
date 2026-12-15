import { LaneIcon } from "./icons";
import { useLang, useT } from "./i18n";
import { LangSwitch } from "./LangSwitch";
import { linkClick } from "./router";
import { LANES, entryHref, laneHref, laneText } from "./routes";

/** 입구: 할 일을 고르는 화면. 고르면 그 길의 작업대로 가요 */
export function Entry() {
  const t = useT();
  const lang = useLang();
  return (
    <div className="wb wb-entry">
      <header className="wb-etop">
        <a className="wb-brand" href={entryHref()} onClick={linkClick}>
          <img src="/brand/fettle-mark.png" alt="" width={24} height={24} />
          <span>Fettle</span>
        </a>
        <LangSwitch />
      </header>
      <main className="wb-emain">
        <div className="wb-ehd">
          <h1>{t("어떤 일부터 할까요?", "Where do you want to start?")}</h1>
          <p>{t("화면 규칙을 시스템이 지키게 하고, AI는 그 안에서 화면을 만들어요.", "The system keeps the design rules, and AI builds screens inside them.")}</p>
        </div>
        <ul className="wb-cards">
          {LANES.map((base) => {
            const lane = laneText(base, lang);
            return (
            <li key={lane.id}>
              <a className="wb-card" href={laneHref(lane.id)} onClick={linkClick}>
                <span className="wb-card-ic">
                  <LaneIcon id={lane.id} />
                </span>
                <b>{lane.title}</b>
                <small>{lane.blurb}</small>
                <span className="wb-card-steps">{lane.steps.join(" > ")}</span>
              </a>
            </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
