// 화면 문구 한 곳 모음. 라벨은 명사형, 설명은 해요체 (docs/korean-style.md).
export const copy = {
  product: "Fettle",
  tagline: "규칙은 시스템이 지키고, AI는 그 안에서 화면을 만들어요",
  tabs: { widgets: "위젯", components: "컴포넌트", tokens: "토큰", icons: "아이콘", harness: "Fettle", docs: "문서" },
  toast: {
    fixed: (n: number) => `대비가 모자란 색 ${n}개를 자동으로 고쳤어요`,
    reset: "기본값으로 돌렸어요",
    preset: (name: string) => `${name} 프리셋을 적용했어요`,
    linkCopied: "링크를 복사했어요",
    linkFailed: "복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요",
    exported: (name: string) => `${name} 파일을 복사했어요`,
  },
} as const;
