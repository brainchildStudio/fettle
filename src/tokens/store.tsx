// 다이얼 상태: URL 쿼리 > localStorage > 기본값. 바뀔 때마다 :root 에 CSS 변수를 심고 주소창 쿼리를 맞춘다.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TokenContext, type ToastItem, type TokenCtx } from "./context.ts";
import { APP_DIALS, QUERY_KEYS, buildTokens, dialsToQuery, parseDials, presetBySlug, presetDials, sameDials, type Dials } from "./engine.ts";
import { record, redo as redoStep, seal, startHistory, undo as undoStep } from "./history.ts";
import { copy } from "@/copy";

const STORAGE_KEY = "fettle.tokens.1";
const OLD_STORAGE_KEY = "harness.tokens.1"; // 이름 바꾸기 전 저장값도 읽어요

function readInitial(): Dials {
  if (typeof window === "undefined") return APP_DIALS;
  const q = new URLSearchParams(window.location.search);
  if (QUERY_KEYS.some((k) => q.has(k))) return parseDials(q);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(OLD_STORAGE_KEY);
    if (raw) return parseDials(JSON.parse(raw));
  } catch {
    // 저장소가 막혀 있어도 동작한다
  }
  return APP_DIALS;
}

const typing = (el: EventTarget | null) => {
  const t = el as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
};

// 쿼리에서 다이얼 키만 바꾸고 나머지(cat, tab 같은 화면 상태)는 지킨다
export function writeUrl(dials: Dials) {
  const q = new URLSearchParams(window.location.search);
  for (const k of QUERY_KEYS) q.delete(k);
  new URLSearchParams(dialsToQuery(dials)).forEach((v, k) => q.set(k, v));
  const s = q.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}${window.location.hash}`);
}

export function TokenProvider({ children }: { children: (tokens: ReturnType<typeof buildTokens>) => ReactNode }) {
  const [dials, setDials] = useState<Dials>(readInitial);
  const [panelOpen, setPanelOpen] = useState(() => typeof window !== "undefined" && window.innerWidth >= 1024);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const tokens = useMemo(() => buildTokens(dials), [dials]);
  const toastId = useRef(0);
  const hist = useRef(startHistory(dials));
  const [steps, setSteps] = useState({ back: 0, fwd: 0 });

  const toast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // CSS 변수 주입. 그림을 그리기 전에 심어 깜빡임을 줄인다
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(tokens.vars)) root.style.setProperty(k, v);
    root.dataset.theme = dials.theme;
    root.dataset.motion = dials.motion;
    root.dataset.paper = dials.paper;
  }, [tokens, dials.theme, dials.motion, dials.paper]);

  // 저장과 주소창은 처음 로드에서도 맞춘다 (공유 링크가 곧 현재 상태)
  useEffect(() => {
    writeUrl(dials);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dials));
    } catch {
      // 무시
    }
  }, [dials]);

  const fixKey = useRef("");
  useEffect(() => {
    const key = tokens.fixes.map((f) => f.token).join(",");
    if (fixKey.current !== "" && key !== fixKey.current && tokens.fixes.length > 0) toast(copy.toast.fixed(tokens.fixes.length));
    fixKey.current = key || "-";
  }, [tokens, toast]);

  useEffect(() => {
    const next = record(hist.current, dials, Date.now());
    if (next === hist.current) return;
    hist.current = next;
    setSteps({ back: next.past.length, fwd: next.future.length });
  }, [dials]);

  const step = useCallback((dir: "back" | "fwd") => {
    const next = dir === "back" ? undoStep(hist.current) : redoStep(hist.current);
    if (next === hist.current) return;
    hist.current = next;
    setSteps({ back: next.past.length, fwd: next.future.length });
    setDials(next.present);
  }, []);

  useEffect(() => {
    const close = () => (hist.current = seal(hist.current));
    const onUndoKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || (e.key !== "z" && e.key !== "Z") || typing(e.target)) return;
      e.preventDefault();
      step(e.shiftKey ? "fwd" : "back");
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("pointerup", close);
    window.addEventListener("keyup", close);
    window.addEventListener("keydown", onUndoKey);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("pointerup", close);
      window.removeEventListener("keyup", close);
      window.removeEventListener("keydown", onUndoKey);
    };
  }, [step]);

  // 색상각을 직접 돌리면 프리셋의 브랜드 색(primary, secondary)은 내려놓는다
  const set = useCallback((patch: Partial<Dials>) => {
    setDials((d) =>
      parseDials(
        {
          ...d,
          ...patch,
          ...(patch.hue !== undefined && patch.secondary === undefined ? { secondary: null } : {}),
          ...(patch.hue !== undefined && patch.primary === undefined ? { primary: null } : {}),
        },
        d,
      ),
    );
  }, []);
  const reset = useCallback(() => {
    setDials(APP_DIALS);
    toast(copy.toast.reset);
  }, [toast]);
  // 프리셋을 입혀도 지금의 라이트·다크는 지킨다. 밝기를 정해 둔 프리셋(유리)만 그 밝기로 연다
  const applyPreset = useCallback(
    (slug: string) => {
      const p = presetBySlug(slug);
      if (!p) return;
      setDials((prev) => presetDials(p, p.theme ?? prev.theme));
      toast(copy.toast.preset(p.name));
    },
    [toast],
  );
  const copyLink = useCallback(async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast(copy.toast.linkCopied);
      return true;
    } catch {
      toast(copy.toast.linkFailed);
      return false;
    }
  }, [toast]);

  const value = useMemo<TokenCtx>(
    () => ({
      dials,
      tokens,
      isDefault: sameDials(dials, APP_DIALS),
      set,
      reset,
      applyPreset,
      copyLink,
      panelOpen,
      setPanelOpen,
      toasts,
      toast,
      history: steps,
      undo: () => step("back"),
      redo: () => step("fwd"),
    }),
    [dials, tokens, set, reset, applyPreset, copyLink, panelOpen, toasts, toast, steps, step],
  );

  return <TokenContext.Provider value={value}>{children(tokens)}</TokenContext.Provider>;
}
