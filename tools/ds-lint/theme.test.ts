// 두 테마에서 값이 다른 토큰으로 바꾸는 수정은 상대 색을 확실히 알 때만 자동이에요. 검토에서 재현한 입력을 그대로 둬요
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fixSource, loadConfig } from "./lint.ts";

const root = mkdtempSync(join(tmpdir(), "fettle-theme-"));
mkdirSync(join(root, "app"));
writeFileSync(join(root, "package.json"), "{}");
writeFileSync(
  join(root, "app/globals.css"),
  ":root{--background:#ffffff;--surface-card:#f5f5f5;--foreground:#111111;--text-muted:#666666;--line:#dddddd;}\n.dark{--background:#0a0a0a;--surface-card:#1a1a1a;--foreground:#fafafa;--text-muted:#aaaaaa;--line:#333333;}\n",
);
const cfg = loadConfig(root);
const fixed = (file: string, src: string) => fixSource(file, src, cfg).text;
const vars = (s: string) => s.match(/var\(/g)?.length ?? 0;

const jsx = (body: string) => `export const A=()=>${body};\n`;

/** 상대 색을 모르거나, 바꾸면 한쪽 테마에서 안 보이게 되는 입력 */
const UNSURE: [string, string, string][] = [
  ["바탕만 있고 글자색은 다른 CSS", "src/a.tsx", jsx(`<div style={{background:"#ffffff"}}><p>이름</p></div>`)],
  ["글자색이 자식 컴포넌트 안", "src/a.tsx", `const N=()=><p style={{color:"#222222"}}>이름</p>;\n${jsx(`<div style={{background:"#ffffff"}}><N/></div>`)}`],
  ["글자색이 style 상수", "src/a.tsx", `const s={color:"#222222"};\n${jsx(`<div style={{background:"#ffffff"}}><p style={s}>이름</p></div>`)}`],
  ["바탕과 글자색 모두 style 상수", "src/a.tsx", `const s={card:{background:"#ffffff"},n:{color:"#333333"}};\n${jsx(`<div style={s.card}><p style={s.n}>이름</p></div>`)}`],
  ["대괄호 바탕과 글자", "src/a.tsx", jsx(`<div className="bg-[#ffffff] text-[#222222]"><p>이름</p></div>`)],
  ["text-gray-900", "src/a.tsx", jsx(`<div className="bg-[#ffffff] text-gray-900"><p>이름</p></div>`)],
  ["cn 조건 바탕", "src/a.tsx", `export const A=({on})=><div className={cn("p-4", on ? "bg-[#ffffff]" : "bg-[#f5f5f5]")}><p className="text-gray-900">이름</p></div>;\n`],
  ["hover 변형", "src/a.tsx", jsx(`<div className="hover:bg-[#ffffff] text-[#222222]"><p>이름</p></div>`)],
  ["dark 변형", "src/a.tsx", jsx(`<div className="bg-[#ffffff] dark:bg-[#111111] text-black dark:text-white"><p>이름</p></div>`)],
  ["색 이름", "src/a.tsx", jsx(`<div style={{background:"#ffffff",color:"black"}}><p>이름</p></div>`)],
  ["rgb()", "src/a.tsx", jsx(`<div style={{background:"#ffffff",color:"rgb(34,34,34)"}}><p>이름</p></div>`)],
  ["조건식 글자색", "src/a.tsx", `export const A=({e})=><div style={{background:"#ffffff",color:e?"#222222":"#333333"}}><p>이름</p></div>;\n`],
  ["바탕 글자는 남는 노란 바탕", "src/a.tsx", jsx(`<div style={{background:"#ffe9a8"}}><p style={{color:"#111111"}}>이름</p></div>`)],
  ["그라디언트 바탕", "src/a.tsx", jsx(`<div style={{background:"linear-gradient(#ffe9a8,#ffd080)"}}><p style={{color:"#111111"}}>이름</p></div>`)],
  ["Tailwind 바탕", "src/a.tsx", jsx(`<div className="bg-amber-100"><p style={{color:"#111111"}}>이름</p></div>`)],
  ["CSS 모듈 바탕", "src/a.tsx", jsx(`<div className={s.yellow}><p style={{color:"#111111"}}>이름</p></div>`)],
  ["사진 위 흰 글자", "src/a.tsx", jsx(`<div className="hero"><p style={{color:"#ffffff"}}>이름</p></div>`)],
  ["svg", "src/a.tsx", jsx(`<svg style={{background:"#ffffff"}}><path fill="#222222"/><text fill="#222222">x</text></svg>`)],
  ["backgroundColor", "src/a.tsx", jsx(`<div style={{backgroundColor:"#ffffff"}}><p className="text-neutral-800">이름</p></div>`)],
  ["children", "src/a.tsx", `export const A=({children})=><div style={{background:"#ffffff"}}>{children}</div>;\n`],
  ["펼친 속성", "src/a.tsx", `export const A=(p)=><div style={{background:"#ffffff"}}><p {...p}>이름</p></div>;\n`],
  ["하이픈이 든 프로젝트 클래스", "src/a.tsx", jsx(`<div style={{background:"#ffffff"}}><div className="banner-yellow"><p style={{color:"#111111"}}>이름</p></div></div>`)],
  ["바탕을 모르는 버튼 글자", "src/a.tsx", jsx(`<div style={{background:"#ffffff"}}><button style={{color:"#222222"}}>저장</button></div>`)],
  ["JSX 밖 cva", "src/a.tsx", `export const b=cva("bg-[#ffffff] text-[#222222]");\n`],
  ["CSS 바탕만", "src/a.css", `.card { background: #ffffff; }\n`],
  ["CSS 바탕과 다른 글자", "src/a.css", `.card { background: #ffe9a8; }\n.name { color: #111111; }\n`],
  ["CSS body black", "src/a.css", `body { color: black; }\n.card { background: #ffffff; }\n`],
  ["CSS body hsl", "src/a.css", `body { color: hsl(0 0% 13%); }\n.card{background:#ffffff}\n`],
  ["CSS body rgb", "src/a.css", `body { color: rgb(34, 34, 34); }\n.card{background:#ffffff}\n`],
  ["CSS 그림 바탕", "src/a.css", `body { color: #222222; }\n.card { background: #ffffff url(a.png) no-repeat; }\n`],
  ["CSS 그라디언트", "src/a.css", `body{color:#222222}\n.card { background: linear-gradient(#ffffff, #f5f5f5); }\n`],
  ["CSS important", "src/a.css", `body { color: #222222; }\n.card { background: #ffffff !important; }\n`],
  ["CSS 대문자", "src/a.css", `body { COLOR: #222222; }\n.card { BACKGROUND: #ffffff; }\n`],
  ["CSS 지역 변수", "src/a.css", `.w { --ink: #222222; color: var(--ink); }\n.card { background: #ffffff; }\n`],
  ["CSS 중첩 글자 밖", "src/a.css", `.w { color: #222222;\n  .card { background: #ffffff; }\n}\n`],
  ["CSS 중첩 바탕 안", "src/a.css", `.card { background: #ffffff;\n  .name { color: #222222; }\n}\n`],
  ["CSS 뒤에 다시 적은 선택자", "src/a.css", `.card { color: #111111; }\n.x { color: #222222 }\n.card { background: #ffffff; }\n`],
  ["CSS 자손 글자색", "src/a.css", `.card { color: #111111; background: #ffffff; }\n.card .sub { color: #222222; }\n`],
  ["CSS 어두운 선택자", "src/a.css", `.dark .card { background: #111111; color: #ffffff; }\n`],
  ["CSS 주석", "src/a.css", `/* color: #222222 */\n.card { background: #ffffff; }\n`],
  ["HTML class", "src/a.html", `<body class="text-[#222222]"><div style="background: #ffffff">이름</div></body>\n`],
  ["HTML style 태그", "src/a.html", `<style>body{color:#222222}</style><div style='background:#ffffff'>이름</div>\n`],
  ["HTML style 속성", "src/a.html", `<body style="color:#222222"><div style="background-color:#ffffff;padding:4px">이름</div></body>\n`],
];

describe("두 테마 토큰으로 바꾸는 수정", () => {
  it.each(UNSURE)("상대 색을 모르면 색을 자동으로 바꾸지 않아요: %s", (_name, file, src) => {
    const out = fixed(file, src);
    expect(vars(out)).toBe(vars(src));
  });

  it("바탕과 글자색을 함께 알고 두 테마에서 읽히면 둘 다 바꿔요", () => {
    expect(vars(fixed("src/a.tsx", jsx(`<p style={{color:"#111111",background:"#ffffff"}}>이름</p>`)))).toBe(2);
    expect(vars(fixed("src/a.tsx", jsx(`<div className="bg-[#ffffff]"><p className="text-[#111111]">이름</p></div>`)))).toBe(2);
    expect(vars(fixed("src/a.css", `.card { color: #111111; background: #ffffff; }\n`))).toBe(2);
  });

  it("글자가 없는 면은 바탕을 바꿔요", () => {
    expect(vars(fixed("src/a.tsx", jsx(`<div style={{background:"#ffffff",height:8}} />`)))).toBe(1);
  });
});

describe("--fix 를 두 번 돌려도 결과가 같아요", () => {
  const card = (c: string) => `<p style={{color:"${c}",background:"#ffffff"}}>a</p>`;
  it.each([
    ["src/a.tsx", jsx(`<div><p style={{color:"#111111"}}>a</p><p style={{color:"#121212"}}>b</p><p style={{color:"#181818"}}>c</p></div>`)],
    ["src/a.tsx", jsx(`<div>${card("#111111")}${card("#121212")}</div>`)],
    ["src/a.tsx", jsx(`<div>${card("#111111")}${card("#121212")}${card("#181818")}</div>`)],
    ["src/a.css", `.a{color:#111111}\n.b{color:#141414}\n.c{color:#1c1c1c}\n`],
    ["src/a.css", `.a{color:#111111;background:#ffffff}\n.b{color:#121212;background:#ffffff}\n`],
  ])("%s %#", (file, src) => {
    const once = fixed(file, src);
    expect(fixed(file, once)).toBe(once);
  });
});
