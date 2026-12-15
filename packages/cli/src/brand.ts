// 이름은 레포 맨 위 brand.json 한 곳에서만 정해요. 플러그인 매니페스트, 마켓플레이스, npm 패키지, 명령 이름은 모두 여기서 만들어요(pnpm plugin:build).
import brand from "../../../brand.json" with { type: "json" };

export const BRAND = brand;
/** 명령 이름. 사용자에게 보이는 안내 글의 `fettle lint` 같은 자리에 써요 */
export const CLI = brand.name;
