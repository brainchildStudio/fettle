// 대비 위반의 안내 글. 글자가 이미 가장 밝거나 어두우면 바탕을 고치라고 말하고, 기준을 실제로 넘는 값을 계산해서 보여 줘요.
import { P, colorDistance, contrast, hexToOklch, nudgeForContrast, resolveVar, v, worstContrast } from "./palette.ts";

/** 글자 대비 기준. 큰 글자(24px 이상, 또는 굵은 18.66px 이상)는 3:1, 나머지는 4.5:1 */
export const AA_NORMAL = 4.5;
export const AA_LARGE = 3;

export function isLargeText(px: number | null, weight: number | null): boolean {
  if (px === null) return false;
  return px >= 24 || (px >= 18.66 && (weight ?? 400) >= 700);
}

/** font-weight 값(숫자, bold, bolder)을 숫자로. 모르면 null */
export function weightOf(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return raw;
  const t = raw.trim().toLowerCase();
  if (t === "bold" || t === "bolder") return 700;
  if (t === "normal") return 400;
  const n = Number(t);
  return Number.isNaN(n) ? null : n;
}

export interface ContrastGuide {
  message: string;
  how: string;
  messageEn: string;
  howEn: string;
}

const ratioText = (n: number) => n.toFixed(2);

/** 글자 표현으로 부르는 이름: 흰 글자(#fff), 글자 #333 */
function fgLabel(expr: string, hex: string): string {
  if (hex === "#ffffff") return `흰 글자(${expr})`;
  if (hex === "#000000") return `검은 글자(${expr})`;
  return `글자 ${expr}`;
}

/** 글자색과 같은 쪽 계열로 기준을 넘기는 프로젝트 토큰 중 현재 글자색에 가장 가까운 것 */
function passingTextToken(fgHex: string, fgExpr: string, bgExpr: string, min: number, theme: "light" | "dark"): { name: string; ratio: number } | null {
  const names = P.tiers?.text?.[0] ?? P.roleVars.text;
  let best: { name: string; ratio: number; d: number } | null = null;
  for (const name of names) {
    if (v(name) === fgExpr.trim()) continue;
    const w = worstContrast(v(name), bgExpr);
    if (!w || w.ratio < min) continue;
    const value = resolveVar(name, theme);
    if (!value) continue;
    const d = colorDistance(fgHex, value);
    if (!best || d < best.d) best = { name, ratio: w.ratio, d };
  }
  return best && { name: best.name, ratio: best.ratio };
}

/** 대비가 기준에 못 미치면 안내 글을 만들어요. 넘으면 null */
export function contrastGuide(fgExpr: string, bgExpr: string, large: boolean): ContrastGuide | null {
  const min = large ? AA_LARGE : AA_NORMAL;
  const w = worstContrast(fgExpr, bgExpr);
  if (!w || w.ratio >= min) return null;
  const fg = hexToOklch(w.fg);
  const bg = hexToOklch(w.bg);
  const textLighter = fg.l > bg.l;
  // 글자를 가장 밝게(흰색) 또는 가장 어둡게(검정) 해도 못 넘으면 고칠 곳은 바탕이에요
  const reach = contrast(textLighter ? "#ffffff" : "#000000", w.bg);
  const extreme = textLighter ? fg.l >= 0.985 : fg.l <= 0.03;
  const minText = String(min);
  const mode = w.theme === "dark" && P.themes.length > 1;
  const label = fgLabel(fgExpr, w.fg);
  const head = `${label}${label.endsWith(")") ? "와" : " 와"} 바탕 ${bgExpr} 의 대비가 ${ratioText(w.ratio)}:1 로 기준 ${minText}:1 에 못 미쳐요${mode ? " (어두운 모드)" : ""}`;
  const headEn = `Text ${fgExpr} on background ${bgExpr} has a contrast of ${ratioText(w.ratio)}:1, under the ${minText}:1 needed${mode ? " (dark mode)" : ""}`;
  const alt = passingTextToken(w.fg, fgExpr, bgExpr, min, w.theme);
  const altText = alt ? ` 또는 글자를 ${v(alt.name)}로 바꿔요(${ratioText(alt.ratio)}:1).` : "";
  const altEn = alt ? ` Or change the text to ${v(alt.name)} (${ratioText(alt.ratio)}:1).` : "";

  if (reach < min || extreme) {
    const sign = textLighter ? -1 : 1;
    const nb = nudgeForContrast(bg.h, bg.l, bg.c, sign, [w.fg], min);
    const got = contrast(nb, w.fg);
    if (got >= min) {
      const why = extreme ? `글자가 이미 가장 ${textLighter ? "밝아서" : "어두워서"}` : `글자를 ${textLighter ? "밝게" : "어둡게"} 해도 기준에 못 미쳐서`;
      const darker = textLighter ? "어둡게" : "밝게";
      return {
        message: head,
        how: `${why} 바탕을 ${darker} 해요(${nb} 쯤, ${ratioText(got)}:1).${altText}`,
        messageEn: headEn,
        howEn: `${extreme ? `The text is already as ${textLighter ? "light" : "dark"} as it gets, so ` : "Changing the text cannot reach the target, so "}make the background ${textLighter ? "darker" : "lighter"} (about ${nb}, ${ratioText(got)}:1).${altEn}`,
      };
    }
  }
  const sug = nudgeForContrast(fg.h, fg.l, fg.c, textLighter ? 1 : -1, [w.bg], min);
  const got = contrast(sug, w.bg);
  const textPart = got >= min ? `글자를 ${sug} 쯤으로 바꿔요(${ratioText(got)}:1).` : `글자색만으로는 기준을 넘기 어려워요. 바탕을 바꿔요.`;
  return {
    message: head,
    how: `${textPart}${altText}`,
    messageEn: headEn,
    howEn: got >= min ? `Change the text to about ${sug} (${ratioText(got)}:1).${altEn}` : `Text color alone cannot reach it. Change the background.${altEn}`,
  };
}
