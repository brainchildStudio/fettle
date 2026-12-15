import { Fragment, useEffect, useRef, useState } from "react";
import { TokenProvider } from "@/tokens/store";
import { activePreset, sameDials, type Dials } from "@/tokens/engine";
import { useTokens } from "@/tokens/useTokens";
import { Bench } from "../Bench";
import { DialTab } from "../library/DialTab";
import { StagePanel } from "../library/StagePanel";
import { TabBar } from "../library/TabBar";
import { useLang, useT, type T } from "../i18n";
import { presetName } from "../labels";
import type { Lane } from "../routes";
import { BOARD_KEY } from "./boardKey";
import { ExportTab } from "./ExportTab";
import { PresetRail, TrailBar } from "./PresetsPanel";
import { TokensTab } from "./TokensTab";
import { follow, startTrail, type Trail } from "./trail";
import "../library/library.css";
import "./style.css";

type Tab = "dial" | "tokens" | "export";
const tabsOf = (t: T): { value: Tab; label: string }[] => [
  { value: "dial", label: t("다이얼", "Dials") },
  { value: "tokens", label: t("토큰", "Tokens") },
  { value: "export", label: t("내보내기", "Export") },
];

/** 다이얼로 스타일 작업대. 다이얼 값은 Fettle 기존 저장 방식(주소 쿼리 + 브라우저 저장) 그대로예요 */
export function StyleBench({ lane }: { lane: Lane }) {
  return <TokenProvider>{() => <Inner lane={lane} />}</TokenProvider>;
}

function Inner({ lane }: { lane: Lane }) {
  const t = useT();
  const lang = useLang();
  const { dials, set, tokens, undo, redo } = useTokens();
  const [tab, setTab] = useState<Tab>("dial");
  const [picked, setPicked] = useState(false);
  const [jump, setJump] = useState({ pane: 1, n: 1 });
  const first = useRef(dials);
  const [trail, setTrail] = useState<Trail>(() => startTrail(dials));
  const id = "st-tabs";

  useEffect(() => {
    setTrail((t) => follow(t, dials, Date.now()));
  }, [dials]);

  // 기록의 한 칸으로 가기. 엔진의 되돌리기·다시하기를 칸 수만큼 눌러요
  const go = (index: number) => {
    const diff = index - trail.at;
    for (let i = 0; i < Math.abs(diff); i++) (diff < 0 ? undo : redo)();
  };

  const exportNow = () => {
    setTab("export");
    setJump((j) => ({ pane: 2, n: j.n + 1 }));
  };

  const fixes = tokens.fixes.length;
  const preset = activePreset(dials);
  const step = tab === "export" ? 2 : picked || !sameDials(dials, first.current) ? 1 : 0;
  const status = (
    <>
      <span className="wb-it">
        <i className="wb-dot" />
        {t("저장됨", "Saved")}
      </span>
      <span className="wb-it wb-sep">{preset ? presetName(lang, preset.slug, preset.name) : t("직접 조정함", "Custom")}</span>
      <span className="wb-it wb-sep">{t(`대비 보정 ${fixes}건`, `${fixes} contrast fixes`)}</span>
    </>
  );

  return (
    <Bench
      lane={lane}
      step={step}
      stats={[[t("대비 보정", "Contrast fixes"), t(`${fixes}건`, `${fixes}`)]]}
      action={{ label: t("토큰 내보내기", "Export tokens"), onClick: exportNow }}
      jump={jump}
      status={status}
      panes={[
        // 두 칸 배치라 첫 판은 비워 두고 css 로 감춰요. 처음에 미리보기 판이 열리게 jump 를 1 로 시작해요
        <Fragment key="p" />,
        <Fragment key="s">
          <PresetRail onPicked={() => setPicked(true)} />
          <StagePanel fixed={BOARD_KEY} head={<h2 className="wb-ph">{t("미리보기", "Preview")}<span className="st-sub">{preset ? presetName(lang, preset.slug, preset.name) : t("직접 조정", "Custom")}</span></h2>} dials={dials} onTheme={(theme: Dials["theme"]) => set({ theme })} onSelect={() => undefined} />
          <TrailBar trail={trail} onJump={go} />
        </Fragment>,
        <RightPane key="r" id={id} tab={tab} onTab={setTab} />,
      ]}
    />
  );
}

function RightPane({ id, tab, onTab }: { id: string; tab: Tab; onTab: (t: Tab) => void }) {
  const t = useT();
  return (
    <>
      <TabBar label={t("스타일", "Style")} id={id} tabs={tabsOf(t)} value={tab} onChange={onTab} />
      <div className="wl-tabbody" role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-${tab}`}>
        {tab === "dial" ? <DialTab presets={false} /> : tab === "tokens" ? <TokensTab /> : <ExportTab />}
      </div>
    </>
  );
}
