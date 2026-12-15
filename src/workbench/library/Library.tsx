import { useCallback, useEffect, useMemo, useState } from "react";
import { TokenProvider } from "@/tokens/store";
import { activePreset, type Dials } from "@/tokens/engine";
import { useTokens } from "@/tokens/useTokens";
import { useLang, useT } from "../i18n";
import { presetName } from "../labels";
import { Bench } from "../Bench";
import type { Lane } from "../routes";
import { AssetsPanel } from "./AssetsPanel";
import { DEFAULT_ASSET, assetKey, assetTitle, entriesOf, entryOf, kindNoun, parseAsset, type Asset } from "./assets";
import { ExportSheet } from "./ExportSheet";
import { DownloadIcon } from "./icons";
import { Inspector, type Tab } from "./Inspector";
import { snapOf, summary } from "./lint";
import { StagePanel } from "./StagePanel";
import "./library.css";

const initialAsset = () => parseAsset(new URLSearchParams(location.search).get("asset")) ?? DEFAULT_ASSET;

/** 둘러보기 작업대. 다이얼 값은 Fettle 기존 저장 방식 그대로, 고른 에셋은 ?asset= 에 남겨요 */
export function Library({ lane }: { lane: Lane }) {
  return <TokenProvider>{() => <LibraryBench lane={lane} />}</TokenProvider>;
}

function LibraryBench({ lane }: { lane: Lane }) {
  const t = useT();
  const lang = useLang();
  const { dials, set } = useTokens();
  const [asset, setAsset] = useState<Asset>(initialAsset);
  const [tab, setTab] = useState<Tab>("dial");
  const [exporting, setExporting] = useState(false);
  const [taken, setTaken] = useState(false);

  // 주소에는 asset 만 바꿔 써요. 다이얼 키는 TokenProvider 가 쓰므로 그대로 남겨요
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    q.set("asset", assetKey(asset));
    history.replaceState(null, "", `${location.pathname}?${q.toString()}${location.hash}`);
  }, [asset, dials]);

  // 다른 에셋으로 가면 가져가기 단계는 처음으로
  const pick = useCallback((a: Asset) => {
    setAsset(a);
    setTaken(false);
  }, []);
  const onSelect = useCallback((key: string) => {
    const a = parseAsset(key);
    if (a) pick(a);
  }, [pick]);

  const entry = entryOf(asset);
  const entries = useMemo(() => entriesOf(asset), [asset]);
  const snap = entry ? snapOf(entry) : undefined;
  const sum = !entry && asset.kind === "widgets" ? summary(entries) : null;
  const score = snap ? String(snap.score) : sum ? String(sum.score) : "-";
  const issues = snap ? String(snap.violations.length) : sum ? String(sum.issues) : "-";
  const step = taken ? 2 : entry ? 1 : 0;

  const sub = useMemo(() => {
    if (asset.kind === "icons" || asset.kind === "tokens") return kindNoun(asset.kind, lang);
    if (entry) return `${kindNoun(asset.kind, lang)} · ${entry.size}`;
    return lang === "en" ? `${entries.length} ${kindNoun(asset.kind, lang).toLowerCase()}` : `${kindNoun(asset.kind)} ${entries.length}점`;
  }, [asset, entry, entries.length, lang]);
  const title = assetTitle(asset, lang);
  const preset = activePreset(dials);
  const lintCount = snap ? snap.violations.length : sum ? sum.issues : null;

  const status = (
    <>
      <span className="wb-it">
        <i className="wb-dot wl-ok" />
        {t("저장됨", "Saved")}
      </span>
      <span className="wb-it wb-sep">{title}</span>
      <span className="wb-it wb-sep">{lintCount === null ? t("검사 기록 없음", "No check record") : t(`검사 ${lintCount}건`, `${lintCount} check issues`)}</span>
      <span className="wb-it wb-sep">{preset ? presetName(lang, preset.slug, preset.name) : t("직접 조정함", "Custom")}</span>
    </>
  );

  return (
    <>
      <Bench
        lane={lane}
        step={step}
        stats={[[t("점수", "Score"), score], [t("이슈", "Issues"), issues]]}
        action={{ label: t("토큰 내보내기", "Export tokens"), onClick: () => setExporting(true), icon: <DownloadIcon /> }}
        status={status}
        panes={[
          <AssetsPanel key="a" asset={asset} onPick={pick} />,
          <StagePanel key="s" asset={asset} title={title} sub={sub} dials={dials} onTheme={(theme: Dials["theme"]) => set({ theme })} onSelect={onSelect} />,
          <Inspector key="i" asset={asset} tab={tab} onTab={setTab} onCopied={() => setTaken(true)} onPick={pick} />,
        ]}
      />
      {exporting ? <ExportSheet dials={dials} onClose={() => setExporting(false)} onDone={() => setTaken(true)} /> : null}
    </>
  );
}

