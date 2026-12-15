import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Dials } from "@/tokens/engine";
import { useLang, useT } from "../i18n";
import { isFromFrame, type FrameState, type ToFrame } from "../frame/protocol";
import { assetKey, entryOf, type Asset } from "./assets";
import { CheckIcon, MoonIcon, ReplayIcon, SunIcon } from "./icons";

export const WIDTHS = [390, 768, 1280] as const;
type Width = (typeof WIDTHS)[number];
const FRAME_SRC = `${import.meta.env.BASE_URL}frame.html`;
const PAD = 10;

type Props = {
  /** 에셋 대신 프레임 안 견본 보드 같은 고정 화면을 보일 때 그 키. 이때 asset 은 없어요 */
  fixed?: string;
  /** 판 머리 이름. 기본은 작품 */
  heading?: string;
  asset?: Asset;
  title?: string;
  sub?: string;
  dials: Dials;
  onTheme: (theme: Dials["theme"]) => void;
  onSelect: (key: string) => void;
  /** 판 머리를 통째로 바꿀 때(탭줄 등). 있으면 heading, title, sub 는 쓰지 않아요 */
  head?: ReactNode;
  /** 밝기 고르기를 숨겨요. 밝기와 무관한 화면용 */
  noTheme?: boolean;
  /** 검사 작업대의 화면과 핀 */
  check?: FrameState["check"];
  onPin?: (n: number) => void;
};

/**
 * 가운데 판 「작품」. 판 안의 작품 프레임 하나가 다이얼 값으로 칠해져요.
 * 프레임은 iframe 이라 위젯이 기대는 쇼케이스 스타일이 이 안에서만 먹고, 쉘에는 새지 않아요.
 */
export function StagePanel({ fixed, heading, asset, title, sub, dials, onTheme, onSelect, head, noTheme, check, onPin }: Props) {
  const t = useT();
  const lang = useLang();
  const iframe = useRef<HTMLIFrameElement>(null);
  const well = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pickedWidth, setPickedWidth] = useState<Width | null>(null);
  const [replay, setReplay] = useState(0);
  // 검사 화면의 다시 보기: 잠깐 「보는 중」 > 「다시 봤어요」 > 원래대로
  const [again, setAgain] = useState<"idle" | "busy" | "done">("idle");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const rerun = () => {
    if (again !== "idle") return;
    setReplay((n) => n + 1);
    setAgain("busy");
    timers.current = [window.setTimeout(() => setAgain("done"), 700), window.setTimeout(() => setAgain("idle"), 1900)];
  };

  useLayoutEffect(() => {
    const el = well.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // 고르지 않았으면 판에 들어가는 가장 넓은 폭
  // 검사 화면은 회색 바탕에 여백 24(좁으면 16)로 프레임을 앉혀요
  const pad = check ? (box.w < 480 ? 16 : 24) : PAD;
  const availW = Math.max(0, box.w - pad * 2);
  const auto = [...WIDTHS].reverse().find((w) => w <= availW) ?? WIDTHS[0];
  const width = pickedWidth ?? auto;
  const scale = availW > 0 ? Math.min(1, availW / width) : 1;
  const availH = Math.max(0, box.h - pad * 2);

  const state = useMemo<FrameState>(() => ({ dials, asset: fixed ?? (asset ? assetKey(asset) : ""), replay, check, lang }), [dials, asset, fixed, replay, check, lang]);
  const latest = useRef(state);
  const post = useCallback(() => {
    const msg: ToFrame = { src: "harness-bench", state: latest.current };
    iframe.current?.contentWindow?.postMessage(msg, window.location.origin);
  }, []);
  useEffect(() => {
    latest.current = state;
    post();
  }, [state, post]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== iframe.current?.contentWindow || e.origin !== window.location.origin || !isFromFrame(e.data)) return;
      if (e.data.type === "ready") post();
      else if (e.data.type === "pin") onPin?.(e.data.n);
      else onSelect(e.data.asset);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [post, onSelect, onPin]);

  return (
    <>
      {head ?? (
        <h2 className="wb-ph">
          {heading ?? t("작품", "Work")}
          <span className="wl-ph-sub">
            <b>{title}</b>
            {sub ? <i>{sub}</i> : null}
          </span>
        </h2>
      )}
      <div className="wb-pb wl-stage-pb">
        <div className="wb-well wl-stage" ref={well} style={check ? { padding: pad } : undefined}>
          <div className="wl-frame" style={{ width: width * scale, height: availH }}>
            <iframe ref={iframe} title={t("작품 프레임", "Work frame")} src={FRAME_SRC} className="wl-frame-doc" style={{ width, height: scale > 0 ? availH / scale : availH, transform: `scale(${scale})` }} onLoad={post} />
          </div>
        </div>
      </div>
      <div className="wl-tools" role="toolbar" aria-label={t("작품 도구", "Work tools")}>
        <div className="wl-seg" role="radiogroup" aria-label={t("미리보기 폭", "Preview width")}>
          {WIDTHS.map((w) => (
            <button key={w} type="button" role="radio" aria-checked={w === width} onClick={() => setPickedWidth(w)} title={t(`폭 ${w}`, `Width ${w}`)}>
              {w}
            </button>
          ))}
        </div>
        {noTheme ? null : <div className="wl-seg" role="radiogroup" aria-label={t("밝기", "Brightness")}>
          <button type="button" role="radio" aria-checked={dials.theme === "light"} onClick={() => onTheme("light")} title={t("밝게", "Light")}>
            <SunIcon />
            {t("밝게", "Light")}
          </button>
          <button type="button" role="radio" aria-checked={dials.theme === "dark"} onClick={() => onTheme("dark")} title={t("어둡게", "Dark")}>
            <MoonIcon />
            {t("어둡게", "Dark")}
          </button>
        </div>}
        {check ? <span className="wl-muted ck-wnote tabular">{t(`폭 ${width}`, `Width ${width}`)}</span> : null}
        {check ? (
          <button type="button" className="wl-tool" onClick={rerun} disabled={again !== "idle"} aria-live="polite">
            {again === "busy" ? <ReplayIcon spin /> : again === "done" ? <CheckIcon /> : <ReplayIcon />}
            {again === "busy" ? t("보는 중", "Checking") : again === "done" ? t("다시 봤어요", "Done") : t("다시 보기", "Look again")}
          </button>
        ) : null}
        {asset && entryOf(asset) ? (
          <button type="button" className="wl-tool" onClick={() => setReplay((n) => n + 1)} title={t("움직임 다시 재생", "Replay motion")}>
            <ReplayIcon />
            {t("다시 재생", "Replay")}
          </button>
        ) : null}
      </div>
    </>
  );
}
