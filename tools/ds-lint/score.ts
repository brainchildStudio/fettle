// 디자인 점수: 100 에서 오류 하나당 5점, 경고 하나당 2점을 빼요(0 아래로는 내려가지 않아요). MCP 도구, PR 검사, Fettle 탭이 같은 식을 써요.
export const ERROR_COST = 5;
export const WARN_COST = 2;

export function designScore(errors: number, warnings: number): number {
  return Math.max(0, 100 - errors * ERROR_COST - warnings * WARN_COST);
}
