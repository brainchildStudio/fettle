import { useEffect, useRef } from "react";
import { APP_PRESET, PRESETS, activePreset } from "@/tokens/engine";
import { useTokens } from "@/tokens/useTokens";
import { useLang, useT } from "../i18n";
import { presetName, presetNote } from "../labels";
import { CheckIcon } from "../library/icons";
import type { Trail } from "./trail";

/** 미리보기 판 위의 프리셋 가로 줄. 고른 것은 옅은 회색 면과 체크예요 */
export function PresetRail({ onPicked }: { onPicked: () => void }) {
  const t = useT();
  const lang = useLang();
  const { dials, tokens, applyPreset } = useTokens();
  const current = activePreset(dials);
  const s = tokens.semantic;
  const list = [APP_PRESET, ...PRESETS.filter((p) => p !== APP_PRESET)];

  return (
    <ul className="st-rail" aria-label={t("프리셋 목록", "Preset list")}>
      {list.map((p) => (
        <li key={p.slug}>
          <button
            type="button"
            className="st-preset"
            aria-pressed={current?.slug === p.slug}
            onClick={() => {
              applyPreset(p.slug);
              onPicked();
            }}
          >
            <span className="wl-sw" aria-hidden>
              {p.swatches.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
            <span className="st-preset-t">
              <b>{presetName(lang, p.slug, p.name)}</b>
              <i>{presetNote(lang, p.slug, p.note)}</i>
            </span>
            <span className="st-ck" aria-hidden>
              <CheckIcon />
            </span>
          </button>
        </li>
      ))}
      <li>
        <button type="button" className="st-preset" aria-pressed={current === null} onClick={onPicked}>
          <span className="wl-sw" aria-hidden>
            {[s.surface.canvas, s.accent.default, s.text.default].map((c, i) => (
              <i key={i} style={{ background: c }} />
            ))}
          </span>
          <span className="st-preset-t">
            <b>{t("직접 조정", "Custom")}</b>
            <i>{t("지금 값 그대로 이어 가요", "Current dial values")}</i>
          </span>
          <span className="st-ck" aria-hidden>
            <CheckIcon />
          </span>
        </button>
      </li>
    </ul>
  );
}

/** 미리보기 판 아래의 되돌리기 기록. 단계가 가로로 이어지고 고른 단계는 옅은 회색 알약이에요 */
export function TrailBar({ trail, onJump }: { trail: Trail; onJump: (index: number) => void }) {
  const t = useT();
  const lang = useLang();
  const { history, undo, redo } = useTokens();
  const row = useRef<HTMLOListElement>(null);

  // 새 단계가 쌓이면 지금 자리가 보이게 옆으로 밀어요
  useEffect(() => {
    row.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [trail.at, trail.steps.length]);

  return (
    <div className="st-trail">
      <b className="st-trail-n">{t("되돌리기 기록", "Undo history")}</b>
      <div className="st-trail-btns">
        <button type="button" className="wb-btn" onClick={undo} disabled={history.back === 0} title={t("한 단계 되돌리기 (Cmd+Z)", "Undo one step (Cmd+Z)")}>
          {t("되돌리기", "Undo")}
        </button>
        <button type="button" className="wb-btn" onClick={redo} disabled={history.fwd === 0} title={t("한 단계 다시하기 (Cmd+Shift+Z)", "Redo one step (Cmd+Shift+Z)")}>
          {t("다시", "Redo")}
        </button>
      </div>
      {trail.steps.length === 1 ? (
        <p className="st-trail-empty">{t("아직 바꾼 값이 없어요. 다이얼을 돌리면 여기에 쌓여요", "No changes yet. Turn a dial and they pile up here")}</p>
      ) : (
        <ol className="st-trail-steps" ref={row} aria-label={t("되돌리기 기록", "Undo history")}>
          {trail.steps.map((step, i) => (
            <li key={`${i}-${step.at}`}>
              <button type="button" className="st-step" aria-current={i === trail.at ? "true" : undefined} data-undone={i > trail.at} onClick={() => onJump(i)} title={t("이 단계로 가기", "Go to this step")}>
                {lang === "en" ? step.en : step.label}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
