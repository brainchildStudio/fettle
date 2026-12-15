import { useEffect, useMemo, useState } from "react";
import type { ExportKind } from "@/tokens/export";
import { useTokens } from "@/tokens/useTokens";
import { useLang, useT } from "../i18n";
import { exportLabel, exportNote } from "../labels";
import { CheckIcon, CopyIcon } from "../library/icons";
import { exportFiles, figmaPlan } from "./exports";

const MIME: Record<ExportKind, string> = { css: "text/css", json: "application/json", md: "text/markdown" };

function useFlash() {
  const [on, setOn] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn(null), 1400);
    return () => window.clearTimeout(t);
  }, [on]);
  return [on, setOn] as const;
}

/** 내보내기 탭. 토큰 파일 셋을 미리 보고 복사하거나 받고, Figma 변수로 넣는 길을 안내해요 */
export function ExportTab() {
  const t = useT();
  const lang = useLang();
  const { dials } = useTokens();
  const [kind, setKind] = useState<ExportKind>("css");
  const [flash, setFlash] = useFlash();
  const files = useMemo(() => exportFiles(dials), [dials]);
  const figma = useMemo(() => figmaPlan(dials), [dials]);
  const cur = files.find((f) => f.kind === kind)!;

  const copy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    setFlash(key);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([cur.text], { type: `${MIME[kind]};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = cur.file;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="wl-pad st-exp">
      <div className="wl-line">
        <b>{t("토큰 파일", "Token files")}</b>
        <span className="wl-n tabular">{t(`${files.length}개`, `${files.length}`)}</span>
      </div>
      <div className="wl-seg wl-seg-fill" role="radiogroup" aria-label={t("파일 종류", "File type")}>
        {files.map((f) => (
          <button key={f.kind} type="button" role="radio" aria-checked={f.kind === kind} onClick={() => setKind(f.kind)}>
            {f.file}
          </button>
        ))}
      </div>
      <p className="wl-muted">
        <b className="st-em">{exportLabel(lang, cur.kind, cur.label)}</b> {exportNote(lang, cur.kind, cur.note)}
      </p>
      <pre className="st-pre" tabIndex={0} aria-label={t(`${cur.file} 미리보기`, `${cur.file} preview`)}>
        {cur.text}
      </pre>
      <div className="st-btns">
        <button type="button" className="wb-btn" onClick={() => copy(kind, cur.text)}>
          {flash === kind ? <CheckIcon /> : <CopyIcon />}
          {flash === kind ? t("복사됨", "Copied") : t("복사", "Copy")}
        </button>
        <button type="button" className="wb-btn is-primary" onClick={download}>
          {t("파일 받기", "Download file")}
        </button>
      </div>

      <div className="wl-line st-gap">
        <b>{t("Figma 변수로 넣기", "Push to Figma variables")}</b>
        <span className="wl-n tabular">
          {t(`컬렉션 ${figma.collections}개 · 변수 ${figma.vars}개`, `${figma.collections} collections · ${figma.vars} variables`)}
        </span>
      </div>
      <ol className="st-steps">
        <li>
          {t("Figma MCP 가 연결된 AI 와 이 저장소에서 아래 명령을 실행해요. 지금 다이얼 값이 주소에 담겨 있어요", "Run the command below in this repo with an AI that has Figma MCP connected. The current dial values are carried in the address")}
          <code className="st-cmd">{figma.command}</code>
        </li>
        <li>
          {t(<>만들어진 <b className="st-em">build/figma/push.js</b> 를 Figma MCP 의 <b className="st-em">use_figma</b> 로 돌려요. 같은 이름의 변수는 새로 만들지 않고 고쳐 써요</>, <>Run the generated <b className="st-em">build/figma/push.js</b> with <b className="st-em">use_figma</b> from Figma MCP. Variables with the same name are updated, not duplicated</>)}
        </li>
        <li>
          {t(<>Figma 에서 바꾼 값은 <b className="st-em">pnpm figma pull</b> 로 읽어 와서 다이얼 주소로 돌려받아요</>, <>Read values changed in Figma with <b className="st-em">pnpm figma pull</b> and get them back as a dial address</>)}
        </li>
      </ol>
      <div className="st-btns">
        <button type="button" className="wb-btn" onClick={() => copy("cmd", figma.command)}>
          {flash === "cmd" ? <CheckIcon /> : <CopyIcon />}
          {flash === "cmd" ? t("복사됨", "Copied") : t("명령 복사", "Copy command")}
        </button>
        <button type="button" className="wb-btn" onClick={() => copy("js", figma.script)}>
          {flash === "js" ? <CheckIcon /> : <CopyIcon />}
          {flash === "js" ? t("복사됨", "Copied") : t("넣기 스크립트 복사", "Copy push script")}
        </button>
      </div>
      <p className="wl-muted">{t("Figma 무료 플랜은 컬렉션 하나에 모드를 하나만 둘 수 있어서, 어두운 값은 「Fettle 시맨틱 어둡게」 컬렉션에 따로 들어가요.", "The free Figma plan allows one mode per collection, so dark values go into a separate collection named \"Fettle 시맨틱 어둡게\" (Fettle semantic dark).")}</p>
    </div>
  );
}
