// 어느 주소로 들어와도 작업대(밝은 앱)를 연다. 호스트가 app. 로 시작하면 루트(/check), 아니면 /app 접두사(/app/check).
// 옛 쇼케이스는 ?showcase=1 로만 연다(로컬 확인용). 두 쪽이 서로의 전역 스타일을 끌어오지 않게 갈라 불러온다.
const showcase = new URLSearchParams(location.search).has("showcase");
const isWorkbench = location.hostname.startsWith("app.") || /^\/app(\/|$)/.test(location.pathname);

if (showcase) await import("./boot-site");
else if (isWorkbench) await import("./workbench/boot");
else location.replace(`/app${location.search}${location.hash}`);
