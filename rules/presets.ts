// 규칙 묶음. 기본은 색, 간격, 터치 영역, 대비 넷이고, 나머지(문체, 접근성 이름, 숫자 폭, 글자 크기 단계)는 설정의 presets 로 켜요.
// 글자 크기 단계는 프로젝트 토큰에 글자 크기 변수가 있으면 따로 켜지 않아도 그 기준으로 검사해요.

/** 아무것도 안 켜도 도는 규칙 */
export const BASE_RULES = ["color/token-only", "token/exists", "space/scale", "touch/min-44", "contrast/aa"];

export interface Preset {
  title: string;
  rules: string[];
}

const KO = ["copy/button-noun", "copy/haeyo", "copy/hapsyo", "copy/no-emdash"];

export const PRESETS: Record<string, Preset> = {
  ko: { title: "한국어 화면 문구: 버튼 명사형, 해요체(copyTone 이 hapsyo 면 합쇼체), 긴 줄표 금지", rules: KO },
  type: { title: "글자 크기는 타입 단계만", rules: ["type/scale"] },
  a11y: { title: "아이콘 버튼과 입력창에 이름", rules: ["a11y/label"] },
  finance: { title: "바뀌는 숫자는 고정폭", rules: ["number/tabular"] },
  brainchild: { title: "만든 사람의 기본값 전부(위 넷 묶음 + ko)", rules: [...KO, "type/scale", "a11y/label", "number/tabular"] },
};

export const PRESET_NAMES = Object.keys(PRESETS);

/** 프리셋 이름이 하나라도 틀리면 어떤 이름이 있는지 알려 주는 글. 다 맞으면 null */
export function unknownPresets(names: string[] | undefined): string | null {
  const bad = (names ?? []).filter((n) => !PRESETS[n]);
  return bad.length ? `알 수 없는 프리셋 ${bad.join(", ")}. 있는 프리셋: ${PRESET_NAMES.join(", ")}` : null;
}

export function presetRules(names: string[] | undefined): Set<string> {
  const on = new Set(BASE_RULES);
  for (const n of names ?? []) for (const r of PRESETS[n]?.rules ?? []) on.add(r);
  return on;
}
