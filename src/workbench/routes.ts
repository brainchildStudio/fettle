/** 작업대의 길 넷. 주소는 /app/<id>, 입구는 /app */

export type LaneId = "check" | "style" | "library" | "install";

export type Pane = { title: string; empty: string; hint: string };

export type Lane = {
  id: LaneId;
  /** 입구 카드와 머리줄에 쓰는 이름 */
  title: string;
  /** 입구 카드 설명 */
  blurb: string;
  /** 단계줄 */
  steps: [string, string, string];
  /** 머리줄 주 버튼 */
  action: string;
  /** 머리줄의 점수/이슈 자리 */
  stats: [string, string][];
  /** 판 둘 또는 셋(왼쪽, 가운데, 오른쪽) */
  panes: Pane[];
};

export const LANES: Lane[] = [
  {
    id: "check",
    title: "규칙으로 검사",
    blurb: "코드를 붙여 넣으면 정해진 규칙 12개로 검사하고 고쳐요",
    steps: ["붙여 넣기", "검사", "고치기"],
    action: "검사",
    stats: [["점수", "-"], ["이슈", "-"]],
    panes: [
      { title: "위반 목록", empty: "검사한 코드가 없어요", hint: "코드를 붙여 넣으면 어긴 곳을 여기에 모아 보여 줘요" },
      { title: "코드와 화면", empty: "붙여 넣은 코드가 없어요", hint: "코드를 붙여 넣으면 검사하고, 위반한 자리를 화면에 핀으로 찍어 줘요" },
      { title: "규칙과 고치는 법", empty: "고를 위반이 없어요", hint: "위반을 고르면 어긴 규칙과 고치는 법을 보여 줘요" },
    ],
  },
  {
    id: "style",
    title: "다이얼로 스타일",
    blurb: "색, 모서리, 글자를 다이얼로 정하고 토큰으로 내보내요",
    steps: ["고르기", "다이얼", "내보내기"],
    action: "토큰 내보내기",
    stats: [["대비 보정", "-"]],
    panes: [
      { title: "미리보기", empty: "보여 줄 화면이 없어요", hint: "다이얼을 돌리면 위젯이 바로 달라져요" },
      { title: "다이얼", empty: "조정할 값이 없어요", hint: "색, 모서리, 글자 크기를 여기서 정해요" },
    ],
  },
  {
    id: "library",
    title: "라이브러리",
    blurb: "위젯 39개, 컴포넌트 75개, 아이콘을 열어 봐요",
    steps: ["고르기", "보기", "가져가기"],
    action: "토큰 내보내기",
    stats: [["점수", "-"], ["이슈", "-"]],
    panes: [
      { title: "에셋", empty: "고른 에셋이 없어요", hint: "위젯, 컴포넌트, 아이콘을 분류별로 모아 놓을 자리예요" },
      { title: "작품", empty: "열어 본 작품이 없어요", hint: "에셋을 고르면 한 점씩 크게 보여 줘요" },
      { title: "다이얼", empty: "보여 줄 값이 없어요", hint: "다이얼, 코드, 토큰, 검사 결과를 여기서 봐요" },
    ],
  },
  {
    id: "install",
    title: "내 프로젝트에 설치",
    blurb: "플러그인 한 줄로 검사를 붙이고, npx 로 설정 파일을 만들어요",
    steps: ["명령 복사", "설치", "검사"],
    action: "설치 명령 복사",
    stats: [["규칙", "12"]],
    panes: [
      { title: "단계", empty: "시작한 설치가 없어요", hint: "설치 순서를 한 단계씩 짚어 줘요" },
      { title: "명령", empty: "복사할 명령이 없어요", hint: "내 저장소에서 실행할 한 줄을 여기에 둬요" },
      { title: "깔리는 것", empty: "확인할 파일이 없어요", hint: "플러그인과 init 이 더하는 것을 보여 줘요" },
    ],
  },
];

type LaneText = Omit<Lane, "id">;

/** 길 정의 문구의 영문판 */
const LANES_EN: Record<LaneId, LaneText> = {
  check: {
    title: "Check by rules",
    blurb: "Paste code and it is checked against 12 fixed rules, then fixed",
    steps: ["Paste", "Check", "Fix"],
    action: "Check",
    stats: [["Score", "-"], ["Issues", "-"]],
    panes: [
      { title: "Violations", empty: "No code checked yet", hint: "Paste code and the places that break a rule are collected here" },
      { title: "Code and screen", empty: "No code pasted", hint: "Paste code to check it, and violations are pinned on the screen" },
      { title: "Rule and fix", empty: "No violation selected", hint: "Pick a violation to see the broken rule and how to fix it" },
    ],
  },
  style: {
    title: "Style with dials",
    blurb: "Set color, corners, and type with dials, then export tokens",
    steps: ["Pick", "Dials", "Export"],
    action: "Export tokens",
    stats: [["Contrast fixes", "-"]],
    panes: [
      { title: "Preview", empty: "Nothing to show", hint: "Turn a dial and the widgets change right away" },
      { title: "Dials", empty: "No values to adjust", hint: "Set color, corners, and type size here" },
    ],
  },
  library: {
    title: "Library",
    blurb: "Open 39 widgets, 75 components, and the icons",
    steps: ["Pick", "View", "Take"],
    action: "Export tokens",
    stats: [["Score", "-"], ["Issues", "-"]],
    panes: [
      { title: "Assets", empty: "No asset picked", hint: "Widgets, components, and icons are gathered here by category" },
      { title: "Work", empty: "No work opened", hint: "Pick an asset to see it large, one at a time" },
      { title: "Dials", empty: "No values to show", hint: "See dials, code, tokens, and check results here" },
    ],
  },
  install: {
    title: "Install in my project",
    blurb: "One plugin line adds the check, and npx creates the config files",
    steps: ["Copy", "Install", "Check"],
    action: "Copy install command",
    stats: [["Rules", "12"]],
    panes: [
      { title: "Steps", empty: "No install started", hint: "Walks through the install one step at a time" },
      { title: "Command", empty: "No command to copy", hint: "The one line to run in your repo sits here" },
      { title: "What gets added", empty: "No files to check", hint: "Shows what the plugin and init add" },
    ],
  },
};

/** 길 하나를 언어에 맞는 문구로. id 는 그대로예요 */
export const laneText = (lane: Lane, lang: "ko" | "en"): Lane => (lang === "en" ? { id: lane.id, ...LANES_EN[lane.id] } : lane);

export type Route = { kind: "entry" } | { kind: "lane"; lane: Lane };

/** 앱 도메인(app. 로 시작)이면 작업대가 루트(/)에서 돌아요. 아니면 /app 아래예요 */
export const isRootHost = (hostname: string) => hostname.startsWith("app.");
const currentRooted = () => typeof location !== "undefined" && isRootHost(location.hostname);

/** 주소 한 줄을 화면으로. 모르는 길은 null. rooted 면 /check 꼴(루트), 아니면 /app/check 꼴 */
export function parseRoute(pathname: string, rooted: boolean = currentRooted()): Route | null {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts[0] === "app") parts.shift();
  else if (!rooted) return null;
  if (parts.length === 0) return { kind: "entry" };
  const lane = LANES.find((l) => l.id === parts[0]);
  return lane && parts.length === 1 ? { kind: "lane", lane } : null;
}

export const entryHref = (rooted: boolean = currentRooted()) => (rooted ? "/" : "/app");
export const laneHref = (id: LaneId, rooted: boolean = currentRooted()) => `${rooted ? "" : "/app"}/${id}`;
