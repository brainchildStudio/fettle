import { setLang, useLang, useT, type Lang } from "./i18n";

const LANGS: { value: Lang; label: string }[] = [
  { value: "ko", label: "KO" },
  { value: "en", label: "EN" },
];

/** 한·영 전환. 고른 언어는 랜딩과 같은 키로 브라우저에 남아요 */
export function LangSwitch() {
  const lang = useLang();
  const t = useT();
  return (
    <span className="wb-lang" role="group" aria-label={t("언어", "Language")}>
      {LANGS.map((l) => (
        <button key={l.value} type="button" className={lang === l.value ? "is-on" : undefined} aria-pressed={lang === l.value} onClick={() => setLang(l.value)}>
          {l.label}
        </button>
      ))}
    </span>
  );
}

/** 머리줄의 한·영 토글 하나. 누르면 다른 언어로 바뀌고, 지금 언어가 먼저 보여요 */
export function LangToggle() {
  const lang = useLang();
  const t = useT();
  const next: Lang = lang === "ko" ? "en" : "ko";
  const [on, off] = lang === "ko" ? ["KO", "EN"] : ["EN", "KO"];
  return (
    <button type="button" className="wb-tog" onClick={() => setLang(next)} aria-label={t("언어 바꾸기, 지금 한국어", "Switch language, now English")}>
      <b>{on}</b>
      <i>{off}</i>
    </button>
  );
}
