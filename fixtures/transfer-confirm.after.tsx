// 위의 before 파일에 ds-lint --fix 를 적용한 결과예요. 자동으로 고칠 수 없는 위반은 그대로 남아 있어요.
// 호스트 태그만 써서 화면의 요소 순서가 JSX 순서와 같게 둬요 (Fettle 탭이 핀을 붙일 때 써요).
export function TransferConfirmAfter() {
  return (
    <div style={{ background: "var(--surface-sunken)", padding: "12px", width: 340, color: "#222222" }}>
      <div style={{ background: "var(--surface-canvas)", borderRadius: 14, padding: 20 }}>
        <p style={{ fontSize: 14, color: "#999999", margin: 0 }}>받는 분</p>
        <p style={{ fontSize: 16, fontWeight: 600, margin: "4px 0 16px" }}>이서아 · 새온은행 1002-***-4821</p>
        <p style={{ fontSize: 14, color: "#999999", margin: 0 }}>보낼 금액</p>
        <div className="tabular" style={{ fontSize: 30, fontWeight: 700, color: "var(--text-default)" }}>{(500000).toLocaleString("ko-KR")}원</div>
        <p style={{ fontSize: 12, color: "#bbbbbb", background: "var(--surface-canvas)", margin: "8px 0 0" }}>수수료 0원 · 오늘 안에 도착해요</p>
      </div>
      <input placeholder="받는 분께 남길 메모" style={{ display: "block", width: "100%", height: 44, margin: "12px 0", padding: "0 12px", boxSizing: "border-box" }} />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="h-9" style={{ flex: 1, background: "#eeeeee", border: 0, borderRadius: 10, fontSize: 14 }}>다음</button>
        <button type="button" className="h-8" style={{ flex: 2, background: "#2b6cff", color: "#8fb2ff", border: 0, borderRadius: 10, fontSize: 14, fontWeight: 600 }}>송금</button>
      </div>
      <button type="button" style={{ marginTop: 12, width: 44, height: 44 }}>
        <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" stroke="#333333" strokeWidth="2" /></svg>
      </button>
      <p style={{ fontSize: 12, color: "var(--text-subtle)", margin: "12px 0 0" }}>송금 후에는 취소할 수 없습니다.</p>
    </div>
  );
}
