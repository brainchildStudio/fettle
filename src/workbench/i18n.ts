import { useSyncExternalStore } from "react";

/** 작업대의 한·영 전환. 랜딩(landing/index.html)과 같은 localStorage 키를 써요 */
export type Lang = "ko" | "en";
export const LANG_KEY = "fettle-lang";
const OLD_LANG_KEY = "harness-lang"; // 이름 바꾸기 전 저장값도 읽어요

const parse = (v: string | null): Lang | null => (v === "ko" || v === "en" ? v : null);

function initial(): Lang {
  if (typeof location === "undefined") return "ko";
  const q = parse(new URLSearchParams(location.search).get("lang"));
  if (q) return q;
  try {
    return parse(localStorage.getItem(LANG_KEY)) ?? parse(localStorage.getItem(OLD_LANG_KEY)) ?? "ko";
  } catch {
    return "ko";
  }
}

let lang: Lang = initial();
const listeners = new Set<() => void>();

export const getLang = () => lang;

function applyDoc() {
  if (typeof document !== "undefined") document.documentElement.lang = lang;
}
applyDoc();

export function setLang(next: Lang) {
  if (next === lang) return;
  lang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* 저장소가 막혀 있어도 이번 방문 동안은 바뀌어요 */
  }
  // 주소에 ?lang= 이 있으면 새로 고쳐도 되돌아가지 않게 같이 바꿔요
  const q = new URLSearchParams(location.search);
  if (q.has("lang")) {
    q.set("lang", next);
    history.replaceState(null, "", `${location.pathname}?${q.toString()}${location.hash}`);
  }
  applyDoc();
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const useLang = (): Lang => useSyncExternalStore(subscribe, getLang, () => "ko");

export type T = <V>(ko: V, en: V) => V;

/** `const t = useT(); t("한국어", "English")` 꼴. 언어가 바뀌면 다시 그려요 */
export function useT(): T {
  const l = useLang();
  return ((ko, en) => (l === "en" ? en : ko)) as T;
}
