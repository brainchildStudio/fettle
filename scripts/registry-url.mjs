// 위젯 설치 명령을 만드는 작은 도구. 레지스트리 빌드(build-registry.mjs)와 화면(「AI」 탭 등)이 같은 이름 규칙을 쓰도록 한 곳에 둬요.
// 기본 주소는 공개 배포 주소예요. 시험할 때는 REGISTRY_BASE 환경 변수로 바꿔요(예: http://localhost:4173).

export const REGISTRY_BASE = (process.env.REGISTRY_BASE || "https://fettle.brainchild.studio").replace(/\/+$/, "");

/** 위젯 항목 이름. 분야끼리 id 가 겹쳐도 되도록 <분야>-<id> 예요 */
export const widgetItemName = (domain, id) => `${domain}-${id}`;

/** 항목 JSON 주소 */
export const itemUrl = (name, base = REGISTRY_BASE) => `${base}/r/${name}.json`;

/** 위젯 하나를 받는 명령 한 줄 */
export const installCommand = (domain, id, base = REGISTRY_BASE) => `npx shadcn@latest add ${itemUrl(widgetItemName(domain, id), base)}`;
