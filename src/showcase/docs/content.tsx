// 문서 내용. 글을 데이터로 두고 그리는 쪽(blocks.tsx)과 나눠요. 문구는 여기서만 고쳐요.
import type { ReactNode } from "react";
import { HARNESS } from "@/harness/data.generated";

type Cell = string;
export type Block =
  | { kind: "text"; body: ReactNode }
  | { kind: "code"; body: string; file?: string }
  | { kind: "table"; head: string[]; rows: Cell[][] }
  | { kind: "terms"; rows: [string, string][] }
  | { kind: "steps"; steps: { title: string; blocks: Block[] }[] }
  | { kind: "sizes" }
  | { kind: "facts"; rows: [string, string][] }
  | { kind: "cards"; rows: { title: string; body: string; tag: string }[] }
  | { kind: "sub"; title: string }
  | { kind: "video"; src: string; poster: string; caption: string };

export type Chapter = { id: string; label: string; blocks: Block[] };

const mono = (s: string) => (
  <code className="dx-code">{s}</code>
);

export const SIZE_SPECS = [
  { name: "small", across: 1, down: 1 },
  { name: "medium", across: 2, down: 1 },
  { name: "large", across: 2, down: 2 },
  { name: "xlarge", across: 4, down: 2 },
] as const;

const WIDGET_PROPS = [
  ["size", "small | medium | large | xlarge", "필수", "격자에서 차지하는 칸이에요. 1x1, 2x1, 2x2, 4x2"],
  ["index", "number", "0", "격자 안의 순서예요. 등장 시간 차이를 정해요"],
  ["label", "string", "없음", "스크린 리더가 읽는 이름이에요"],
  ["glow", "boolean | 옵션", "없음", "올려 두면 뒤에 빛이 번져요"],
  ["glowActive", "boolean", "false", "올리지 않아도 빛을 켜 둬요. 실시간 상태에 써요"],
  ["pressable", "boolean", "false", "누르면 살짝 눌려요. 안에 버튼이 있는 위젯은 꺼요"],
  ["onPress", "() => void", "없음", "위젯을 눌렀을 때 불려요"],
  ["beam", "boolean | 옵션", "없음", "테두리를 따라 빛이 돌아요"],
  ["surfaceClassName", "string", "없음", "바탕을 통째로 바꿀 때 써요"],
  ["className", "string", "없음", "바깥 래퍼에 붙는 클래스예요"],
];

const COLUMNS = ["이름", "형식", "기본값", "설명"];

export const CHAPTERS: Chapter[] = [
  {
    id: "intro",
    label: "처음이라면",
    blocks: [
      { kind: "text", body: "AI에게 화면을 만들어 달라고 하면 색과 간격을 그때그때 다르게 고르곤 해요. Fettle 는 디자인 규칙을 미리 정해 두고, AI가 파일을 고칠 때마다 바로 검사해서 어긋난 곳을 고치게 하는 도구 모음이에요." },
      {
        kind: "video",
        src: "/demo/fettle-demo.mp4",
        poster: "/demo/fettle-demo.poster.webp",
        caption: "80초 시연. 규칙을 안 읽힌 AI가 만든 송금 확인 화면에서 훅이 위반 23건을 돌려 주고, AI가 그 안내만 보고 0건까지 고쳐요. 이어서 브랜드 색 토큰과 다이얼로 화면 전체를 바꿔요.",
      },
      {
        kind: "steps",
        steps: [
          { title: "위젯 구경하기", blocks: [{ kind: "text", body: <>위젯 탭에서 위젯을 둘러봐요. 위젯 모서리의 {mono("</>")} 단추를 누르면 코드와 설치 명령이 나와요.</> }] },
          { title: "색과 모양 바꿔 보기", blocks: [{ kind: "text", body: "다이얼에서 색, 모서리, 글꼴을 바꾸면 모든 화면이 함께 바뀌어요. 마음에 들면 「토큰 내보내기」로 값을 받아 가요." }] },
          { title: "내 프로젝트에 붙이기", blocks: [{ kind: "text", body: "같은 규칙과 검사기를 내 프로젝트에서 쓰고 싶으면 다음 장의 Fettle 스타터를 받아요." }] },
        ],
      },
      { kind: "sub", title: "자주 나오는 말" },
      {
        kind: "terms",
        rows: [
          ["토큰", "색이나 간격 같은 디자인 값에 붙인 이름이에요. 값 대신 이름을 쓰면 한 곳만 바꿔도 모든 화면이 따라와요"],
          ["다이얼", "토큰 값을 한꺼번에 바꾸는 조절 장치예요. 넓은 화면에서는 오른쪽에, 폰에서는 위쪽 색 단추 안에 있어요"],
          ["규칙", "화면이 지켜야 할 약속이에요. 색은 토큰으로만 쓰기, 글자 대비 지키기 같은 것들이에요"],
          ["ds-lint", "파일이 규칙을 지키는지 확인하는 검사기예요"],
          ["훅", "AI가 파일을 고친 직후 검사기를 자동으로 돌리는 장치예요"],
        ],
      },
    ],
  },
  {
    id: "get",
    label: "Fettle 받기",
    blocks: [
      { kind: "text", body: <>이 사이트의 규칙과 검사기를 내 React 프로젝트로 옮겨 오는 압축 파일이에요. 규칙 문서, AI가 읽는 안내, 고친 직후 검사하는 훅, 따로 설치할 것 없는 검사기가 들어 있어요. <a href="/fettle-starter.zip" download className="dx-link">Fettle 스타터 받기</a></> },
      { kind: "text", body: "압축 파일 없이 AI에게 규칙, 컴포넌트, 토큰을 읽히고 코드를 검사하게 하려면 MCP 한 줄로 붙여요. Node 20 이상이 필요해요." },
      { kind: "code", body: "claude mcp add fettle -- npx -y @brainchildstudio/fettle-mcp" },
      {
        kind: "steps",
        steps: [
          { title: "풀기", blocks: [{ kind: "text", body: "프로젝트 루트에서 풀어요. 같은 이름의 파일만 덮어써요." }, { kind: "code", body: "unzip fettle-starter.zip\ncp -R fettle-starter/. . && rm -r fettle-starter" }] },
          { title: "설정 합치기", blocks: [{ kind: "text", body: <>AI가 규칙을 읽고 검사를 돌리도록 연결하는 단계예요. {mono(".claude/settings.snippet.json")} 의 훅을 {mono(".claude/settings.json")} 에 합치고, {mono("CLAUDE.md.snippet")} 을 {mono("CLAUDE.md")} 맨 아래에 붙여요.</> }] },
          { title: "첫 검사", blocks: [{ kind: "text", body: <>위반이 나오면 잘 붙은 거예요. 자동으로 고칠 수 있는 것은 {mono("--fix")} 로 고쳐요.</> }, { kind: "code", body: "node .fettle/ds-lint.mjs src\nnode .fettle/ds-lint.mjs --fix src" }] },
        ],
      },
    ],
  },
  {
    id: "start",
    label: "이 레포 실행",
    blocks: [
      { kind: "text", body: "개발자용이에요. 이 사이트의 소스를 내 컴퓨터에서 직접 띄워 볼 때 쓰는 명령이에요." },
      {
        kind: "facts",
        rows: [
          [`${HARNESS.rules.length}개`, "디자인 규칙"],
          ["12개", "다이얼 값"],
          ["4.5:1", "글자 대비 기준"],
        ],
      },
      {
        kind: "steps",
        steps: [
          {
            title: "설치와 실행",
            blocks: [
              { kind: "text", body: <>패키지 관리자는 {mono("pnpm")} 하나만 써요.</> },
              { kind: "code", body: "pnpm install\npnpm dev" },
            ],
          },
          {
            title: "자주 쓰는 명령",
            blocks: [
              {
                kind: "terms",
                rows: [
                  ["pnpm dev", "개발 서버를 켜요"],
                  ["pnpm build", "타입 검사 뒤에 빌드해요"],
                  ["pnpm test", "토큰 엔진과 검사기 테스트를 돌려요"],
                  ["pnpm ds-lint <파일>", "화면 파일이 규칙을 지키는지 검사해요"],
                  ["pnpm rules:build", "규칙 원천에서 llms.txt 와 DESIGN.md 를 다시 만들어요"],
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "grid",
    label: "격자와 크기",
    blocks: [
      { kind: "text", body: <>위젯은 네 가지 크기 중 하나를 골라요. 한 칸은 가로로 늘어나고 높이는 {mono("196px")} 로 고정이라 숫자와 차트가 세로로 어긋나지 않아요. 칸 사이는 16px이에요.</> },
      { kind: "sizes" },
      { kind: "text", body: "분야마다 위젯 수가 달라도 위치를 적지 않아요. 크기만 정하면 진열장이 빈칸 없이 채워요." },
    ],
  },
  {
    id: "use",
    label: "위젯 쓰기",
    blocks: [
      { kind: "text", body: <>위젯 패널의 설치 명령으로 받으면 {mono("src/widgets/<분야>/")} 에 들어와요. {mono(".shelf-grid")} 안의 {mono(".bento")} 에 넣으면 크기에 맞춰 자리를 잡아요.</> },
      {
        kind: "code",
        file: "src/dashboard.tsx",
        body: `import { SpendingWidget } from "@/widgets/finance/spending";
import { WatchlistWidget } from "@/widgets/finance/watchlist";

export const Home = () => (
  <main className="shelf-grid">
    <div className="bento">
      <SpendingWidget index={0} />
      <WatchlistWidget index={1} />
    </div>
  </main>
);`,
      },
    ],
  },
  {
    id: "props",
    label: "속성",
    blocks: [
      { kind: "text", body: <>{mono("Widget")} 은 위젯의 바깥 틀이에요. 나타날 때의 움직임, 마우스를 올리거나 눌렀을 때의 반응, 뒤에 번지는 빛을 맡고, 안쪽 내용은 자유롭게 채워요.</> },
      { kind: "table", head: COLUMNS, rows: WIDGET_PROPS },
      { kind: "sub", title: "WidgetHeader" },
      { kind: "text", body: "위젯 맨 위 줄이에요. 색 칩 아이콘과 이름을 한 줄로 놓아요." },
      {
        kind: "table",
        head: COLUMNS,
        rows: [
          ["icon", "ReactNode", "없음", "색 칩 안의 아이콘이에요"],
          ["title", "ReactNode", "필수", "위젯 이름이에요"],
          ["subtitle", "ReactNode", "없음", "이름 아래 회색 한 줄이에요"],
          ["tint", "string", "accent", "칩 색이에요. series-1 같은 토큰 이름을 써요"],
          ["extra", "ReactNode", "없음", "오른쪽 끝에 붙는 칸이에요"],
        ],
      },
      { kind: "sub", title: "AnimatedNumber" },
      { kind: "text", body: "바뀌는 숫자에는 모두 이걸 써요. 자릿수가 굴러가는 시간은 모션 다이얼이 정해요." },
      {
        kind: "table",
        head: COLUMNS,
        rows: [
          ["value", "number", "필수", "보여 줄 숫자예요"],
          ["format", "Intl 형식", "없음", "천 단위, 퍼센트 같은 형식이에요"],
          ["prefix, suffix", "string", "없음", "숫자 앞뒤에 붙는 글자예요"],
          ["trend", "-1 | 0 | 1", "자동", "자릿수가 돌아가는 방향이에요"],
          ["willChange", "boolean", "false", "초당 여러 번 바뀌는 숫자에만 켜요"],
        ],
      },
    ],
  },
  {
    id: "write",
    label: "위젯 만들기",
    blocks: [
      {
        kind: "steps",
        steps: [
          {
            title: "파일 만들기",
            blocks: [
              { kind: "text", body: <>{mono("src/widgets/분야/이름.tsx")} 에 위젯 하나를 파일 하나로 써요. 색과 크기는 토큰만 읽어요.</> },
              {
                kind: "code",
                file: "src/widgets/finance/savings-goal.tsx",
                body: `import { Airplane20Filled } from "@fluentui/react-icons";
import { AnimatedNumber, Widget, WidgetHeader } from "@/motion";
import { PCT0 } from "@/format";

export function SavingsGoalWidget(props: { index?: number }) {
  return (
    <Widget size="small" index={props.index} label="여행 적금">
      <WidgetHeader icon={<Airplane20Filled />} tint="series-2" title="여행 적금" subtitle="6월 15일 출발" />
      <AnimatedNumber value={0.82} format={PCT0} className="num-md text-heading" />
    </Widget>
  );
}`,
              },
            ],
          },
          {
            title: "분야 목록에 올리기",
            blocks: [
              { kind: "text", body: <>분야마다 폴더 하나와 {mono("catalog.ts")} 하나예요. 분야 이름, 분류, 위젯 목록을 적으면 사이드 목록과 전체 보기에 바로 나와요.</> },
              {
                kind: "code",
                file: "src/widgets/finance/catalog.ts",
                body: `export const domain: Domain = { slug: "finance", name: "금융", order: 1 };
export const categories: Category[] = [{ slug: "goal", name: "목표" }];
export const entries: Entry[] = [
  { id: "savings", file: "finance/savings-goal", title: "여행 적금", description: "적금을 비행 길로 그렸어요", size: "small", category: "goal", tokens: ["widget.surface"], Component: SavingsGoalWidget },
];`,
              },
            ],
          },
          {
            title: "검사하기",
            blocks: [{ kind: "text", body: <>{mono("pnpm ds-lint src/widgets/finance/savings-goal.tsx")} 가 위반 없음으로 끝나면 끝나요.</> }],
          },
        ],
      },
    ],
  },
  {
    id: "theme",
    label: "다이얼과 테마",
    blocks: [
      { kind: "text", body: "다이얼 열두 개 중 하나만 움직여도 사이트 전체의 색과 모양이 한 번에 바뀌어요. 지금 설정은 주소에 담겨서, 링크를 보내면 받은 사람도 같은 화면을 봐요." },
      {
        kind: "terms",
        rows: [
          ["hue, primary, secondary", "브랜드 색. 프리셋을 고르면 hex 로 들어와요"],
          ["neutral", "중성색 온도. cool, neutral, warm"],
          ["paper", "밝은 테마의 바탕. tint, white, ink"],
          ["pairing", "글꼴 짝. pretendard, geist, manrope"],
          ["radius, scale", "모서리 0~20px, 큰 숫자 90~130%"],
          ["density, motion", "밀도 compact, regular, airy. 모션 off, calm, lively"],
          ["theme, trend", "라이트나 다크. 등락색 kr 은 상승 빨강, global 은 상승 초록"],
        ],
      },
      { kind: "text", body: <>코드에서는 {mono("useTokens()")} 로 읽고 바꿔요.</> },
      {
        kind: "code",
        file: "src/ThemeToggle.tsx",
        body: `import { useTokens } from "@/tokens/useTokens";

export function ThemeToggle() {
  const { dials, set } = useTokens();
  const dark = dials.theme === "dark";
  return (
    <button type="button" onClick={() => set({ theme: dark ? "light" : "dark" })}>
      {dark ? "라이트로 바꾸기" : "다크로 바꾸기"}
    </button>
  );
}`,
      },
    ],
  },
  {
    id: "tokens",
    label: "색과 토큰",
    blocks: [
      { kind: "text", body: "화면에 #1a5cf0 같은 값을 직접 적지 않고 토큰 이름을 써요. 그래서 값을 한 곳에서 바꾸면 모든 화면이 따라와요. 토큰은 세 층으로 쌓여 있고, 아래로 갈수록 쓰임에 가까워요." },
      {
        kind: "cards",
        rows: [
          { title: "원시 값", body: "색 단계, 간격, 글자 크기처럼 값만 있는 층이에요", tag: "accent 50~950, space 4~128" },
          { title: "쓰임 이름", body: "「강조 색」「흐린 글자」처럼 쓰임으로 이름 붙인 층이에요. 다이얼이 이 층을 바꿔요", tag: "accent.default, text.muted, trend.up" },
          { title: "컴포넌트", body: "위젯이나 버튼이 위 층에서 골라 쓰는 값이에요", tag: "widget.surface, button.radius, card.bg" },
        ],
      },
      { kind: "text", body: "화면에서는 값을 적지 않고 변수 이름만 써요. 글자와 바탕의 대비가 4.5:1에 못 미치면 엔진이 글자 색을 자동으로 고쳐요." },
      {
        kind: "code",
        file: "src/screen.tsx",
        body: `<div className="bg-[var(--surface-raised)] text-[var(--text-default)]">
  <span className="text-[var(--text-muted)]">지난달보다</span>
  <span style={{ color: "var(--accent-default)" }}>+2.31%</span>
</div>`,
      },
    ],
  },
  {
    id: "figma",
    label: "Figma 연결",
    blocks: [
      { kind: "text", body: "다이얼에서 만든 토큰을 Figma 변수로 넣고, 디자이너가 Figma에서 바꾼 값을 다시 다이얼로 가져와요. 코드와 Figma가 같은 값을 쓰게 돼요. Figma 쪽 작업은 Figma MCP가 연결된 AI가 해요." },
      {
        kind: "steps",
        steps: [
          {
            title: "Figma에 넣기",
            blocks: [
              { kind: "text", body: <>지금 다이얼 주소를 넘기면 넣기 스크립트가 만들어져요. AI가 이 스크립트를 Figma MCP의 {mono("use_figma")} 로 돌려요. 같은 이름의 변수는 새로 만들지 않고 고쳐 써요.</> },
              { kind: "code", body: 'pnpm figma push "?preset=blue"\n# build/figma/push.js 를 use_figma 로 실행' },
            ],
          },
          {
            title: "Figma에서 가져오기",
            blocks: [
              { kind: "text", body: <>읽기 스크립트를 돌린 결과를 파일로 저장하고 {mono("read")} 에 넘기면, 바뀐 값만 골라 다이얼 주소로 알려 줘요. 그 주소를 열면 사이트가 Figma 값으로 바뀌어요.</> },
              { kind: "code", body: 'pnpm figma pull\n# build/figma/pull.js 를 use_figma 로 실행하고 결과를 pulled.json 으로 저장\npnpm figma read pulled.json "?preset=blue"' },
            ],
          },
          {
            title: "컴포넌트와 위젯 넣기",
            blocks: [
              { kind: "text", body: <>컴포넌트 스크립트도 {mono("use_figma")} 로 돌려요. 위젯 화면은 캡처 ID를 분야 수만큼 받은 뒤 헤드리스 브라우저로 찍어 보내요.</> },
              { kind: "code", body: "pnpm figma components\n# build/figma/components.js 를 use_figma 로 실행\nnode scripts/figma-capture-widgets.mjs <promptId> <캡처ID...>" },
            ],
          },
        ],
      },
      { kind: "sub", title: "Figma에 생기는 것" },
      {
        kind: "terms",
        rows: [
          ["Fettle 원시", "색 단계, 간격, 모서리, 글자 크기, 글꼴, 모션 시간이에요. 값만 있고 고르는 목록에는 안 나와요"],
          ["Fettle 시맨틱", "바탕, 글자, 선, 브랜드 색, 등락색, 차트 색이에요. 원시 색을 가리키고, 쓰는 자리(채우기, 글자, 선)에서만 골라져요"],
          ["개발 모드 이름", "변수마다 var(--accent-default) 같은 CSS 이름이 붙어서 개발 모드에서 바로 보여요"],
          ["Fettle 컴포넌트", "버튼(4종, 2크기), 배지, 입력칸, 카드, 목록 줄, 위젯 틀이에요. 색과 모서리, 간격, 글자 크기가 모두 변수에 묶여서 다이얼을 바꿔 다시 넣으면 같이 바뀌어요"],
          ["위젯 화면", "위젯 39개를 분야별로 캡처해 고칠 수 있는 레이어로 넣어요. 생김새를 참고하는 판이라 변수와는 묶이지 않아요"],
        ],
      },
      { kind: "text", body: "Figma 무료 플랜은 컬렉션 하나에 모드를 하나만 둘 수 있어요. 그래서 어두운 테마 값은 「Fettle 시맨틱 어둡게」 컬렉션에 따로 들어가요. 유료 플랜에서는 한 컬렉션 안에 밝게와 어둡게 두 모드로 들어가요." },
      { kind: "text", body: "바탕 종류, 등락색 방식, 테마처럼 Figma 변수에 없는 값은 가져올 때 지금 다이얼 그대로 둬요." },
    ],
  },
  {
    id: "rules",
    label: "규칙과 검사",
    blocks: [
      { kind: "text", body: <>규칙은 화면이 지켜야 할 약속이고, 검사기가 파일마다 지켰는지 확인해요. 아래는 지금 켜져 있는 규칙이에요. 규칙의 원천은 {mono("rules/rules.ts")} 하나예요. 사람이 읽는 문서와 AI가 읽는 파일, 검사기가 모두 여기서 나와요. 규칙을 고치면 {mono("pnpm rules:build")} 로 다시 만들어요.</> },
      { kind: "cards", rows: HARNESS.rules.map((r) => ({ title: r.title, body: r.summary.replace(/`/g, ""), tag: r.id })) },
      { kind: "text", body: <>규칙을 잠깐 꺼야 할 때는 바로 앞 줄에 {mono("// ds-allow 규칙이름: 사유")} 를 적어요.</> },
    ],
  },
];

/** 왼쪽 목차의 묶음. 장의 순서는 CHAPTERS 를 그대로 따라요 */
export const GROUPS: { label: string; ids: string[] }[] = [
  { label: "시작", ids: ["intro", "get", "start"] },
  { label: "위젯", ids: ["grid", "use", "props", "write"] },
  { label: "테마", ids: ["theme", "tokens", "figma"] },
  { label: "검사", ids: ["rules"] },
];
