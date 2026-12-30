// scripts/harness-snapshot.ts 가 만든 파일이에요. 직접 고치지 않아요. 다시 만들기: pnpm harness:snapshot
export const HARNESS = {
  "rules": [
    {
      "id": "color/token-only",
      "title": "토큰 밖 색 금지",
      "titleEn": "No colors outside tokens",
      "summary": "색은 `var(--surface-*)`, `var(--text-*)`, `var(--accent-*)` 같은 토큰으로만 써요. hex, rgb, hsl, oklch 값을 코드에 직접 적지 않아요.",
      "summaryEn": "Use only tokens such as `var(--surface-*)`, `var(--text-*)` and `var(--accent-*)` for color. Never write hex, rgb, hsl or oklch values in code.",
      "why": "색 값이 코드에 박히면 다크 모드, 두 번째 테마, 대비 보정이 그 자리에서 끊겨요. 토큰을 거치면 다이얼 하나로 전체가 같이 바뀌어요.",
      "whyEn": "A hard-coded color breaks dark mode, a second theme and contrast correction right where it sits. Going through a token lets one dial change everything together.",
      "severity": "error",
      "fix": "auto",
      "how": "가장 가까운 토큰으로 바꿔요. 쓰임(글자, 바탕, 선)에 맞는 토큰만 후보로 삼고, 너무 멀면 고치지 않고 알려만 줘요.",
      "howEn": "Swaps in the nearest token. Only tokens that fit the role (text, background, line) are candidates, and if none is close enough it reports without changing anything.",
      "good": "<span style={{ color: \"var(--text-muted)\" }}>",
      "bad": "<span style={{ color: \"#8a8a8a\" }}>",
      "baseline": 18,
      "now": 1,
      "widgetBaseline": 7,
      "widgetNow": 0,
      "widgetFailBaseline": 2,
      "widgetFailNow": 0,
      "sample": {
        "snippet": "#0A84FF",
        "how": "var(--trend-down) 로 바꿔요 (#007df2, 거리 0.03)"
      },
      "autoFixable": 3
    },
    {
      "id": "token/exists",
      "title": "없는 토큰 이름 금지",
      "titleEn": "No unknown token names",
      "summary": "`var(--이름)` 의 이름은 토큰 CSS 에 있는 것만 써요. 폴백을 붙인 `var(--x, #fff)` 도 같아요. 같은 파일이나 그 파일이 가져오는 CSS 에서 직접 정의한 지역 변수는 괜찮아요.",
      "summaryEn": "Every `var(--name)` must name a token that exists in the token CSS, including ones with a fallback like `var(--x, #fff)`. Local variables defined in the same file or in CSS it imports are fine.",
      "why": "없는 변수는 오류 없이 빈 값이 돼요. 시연에서 `var(--accent)` 를 쓴 송금 버튼이 바탕과 같은 색이 되어 화면에서 사라졌어요. 눈으로는 오타인지 알 수 없어서 검사기가 이름을 대조해요.",
      "whyEn": "An unknown variable silently becomes an empty value. In a demo, a transfer button using `var(--accent)` ended up the same color as its background and vanished. A typo is hard to spot by eye, so the checker compares names.",
      "severity": "error",
      "fix": "suggest",
      "how": "이름이 가장 가까운 토큰을 알려 줘요. 쓰임(글자, 바탕, 선)이 맞는지는 사람이나 AI 가 정해서 자동 수정은 하지 않아요.",
      "howEn": "Suggests the closest token name. Whether it fits the role is for a person or an AI to decide, so there is no auto fix.",
      "good": "background: var(--accent-default)  /  style={{ \"--row\": \"48px\" }} 를 정의한 파일에서 var(--row)",
      "bad": "background: var(--accent)  /  color: var(--muted, #888)",
      "baseline": 0,
      "now": 3,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": null,
      "autoFixable": 0
    },
    {
      "id": "type/scale",
      "title": "글자 크기는 타입 단계만",
      "titleEn": "Font sizes from the type scale only",
      "summary": "글자 크기는 타입 단계(12, 14, 16, 18, 22, 28, 36)와 큰 숫자 단계(24, 30, 34)만 써요. 9px 미만은 어떤 경우에도 쓰지 않아요.",
      "summaryEn": "Use only the type steps (12, 14, 16, 18, 22, 28, 36) and the big number steps (24, 30, 34). Never go below 9px.",
      "why": "크기가 제각각이면 위계가 흐려져요. 9px 미만은 읽을 수 없어서 규칙 위반 중에서도 가장 무거워요.",
      "whyEn": "Random sizes blur the hierarchy. Text under 9px cannot be read, so it is the heaviest violation of all.",
      "severity": "error",
      "fix": "auto",
      "how": "가장 가까운 단계로 바꿔요. 같은 거리면 큰 쪽을 골라요. `var(--text-*)` 로 적은 값은 그대로 둬요.",
      "howEn": "Swaps in the nearest step, rounding up on a tie. Values written as `var(--text-*)` are left alone.",
      "good": "className=\"text-[14px]\"  /  font-size: var(--text-sm)",
      "bad": "className=\"text-[13px]\"  /  font-size: 10px",
      "baseline": 42,
      "now": 0,
      "widgetBaseline": 17,
      "widgetNow": 0,
      "widgetFailBaseline": 8,
      "widgetFailNow": 0,
      "sample": {
        "snippet": "text-[14.5px]",
        "how": "14px(var(--text-sm)) 로 바꿔요"
      },
      "autoFixable": 42
    },
    {
      "id": "space/scale",
      "title": "간격은 4의 배수 단계만",
      "titleEn": "Spacing in multiples of 4 only",
      "summary": "padding, margin, gap 은 4의 배수(4, 8, 12, 16, 24, 32, 48...)만 써요. 6px, 10px, 2.5 단계 같은 반 칸은 쓰지 않아요.",
      "summaryEn": "Use only multiples of 4 (4, 8, 12, 16, 24, 32, 48...) for padding, margin and gap. No half steps like 6px, 10px or 2.5.",
      "why": "4px 격자에서 벗어난 간격은 눈으로는 안 보이지만 화면이 쌓일수록 줄이 어긋나요. 밀도 다이얼도 4의 배수 단계를 기준으로 계산해요.",
      "whyEn": "Spacing off the 4px grid is hard to see, but rows drift out of line as screens pile up. The density dial also computes from multiples of 4.",
      "severity": "warn",
      "fix": "auto",
      "how": "가장 가까운 4의 배수로 반올림해요. 같은 거리면 큰 쪽을 골라요.",
      "howEn": "Rounds to the nearest multiple of 4, up on a tie.",
      "good": "className=\"gap-2 p-4\"  /  padding: 0 var(--space-4)",
      "bad": "className=\"gap-[7px] p-2.5\"  /  padding: 0 10px",
      "baseline": 49,
      "now": 0,
      "widgetBaseline": 32,
      "widgetNow": 0,
      "widgetFailBaseline": 8,
      "widgetFailNow": 0,
      "sample": {
        "snippet": "px-3.5",
        "how": "16px 로 바꿔요"
      },
      "autoFixable": 49
    },
    {
      "id": "touch/min-44",
      "title": "누르는 요소는 44px 이상",
      "titleEn": "Tap targets at least 44px",
      "summary": "버튼, 탭, 누르는 행은 높이가 44px 이상이어야 해요. 눈에 보이는 크기가 작을 때는 `hit-44` 로 누르는 영역만 넓혀요.",
      "summaryEn": "Buttons, tabs and tappable rows must be at least 44px tall. When the visible size is smaller, widen only the tap area with `hit-44`.",
      "why": "손가락 끝은 약 44px 예요. 작은 버튼은 잘못 눌리고, 금융 화면에서는 잘못 누른 한 번이 송금 실수로 이어져요.",
      "whyEn": "A fingertip is about 44px. Small buttons get mis-tapped, and in a finance screen one wrong tap can become a wrong transfer.",
      "severity": "error",
      "fix": "suggest",
      "how": "높이를 `min-h-11`(44px)로 올리거나, 보이는 크기를 두고 누르는 영역만 `hit-44` 클래스로 넓혀요. 안쪽 간격을 바꾸는 일이라 자동 수정은 하지 않아요.",
      "howEn": "Raise the height to `min-h-11` (44px), or keep the visible size and widen only the tap area with the `hit-44` class. It changes inner spacing, so there is no auto fix.",
      "good": "<button className=\"min-h-11 px-4\">  /  <Segmented className=\"hit-44\" />",
      "bad": "<button className=\"h-8 px-3\">  /  .chip { height: 32px; cursor: pointer }",
      "baseline": 3,
      "now": 0,
      "widgetBaseline": 1,
      "widgetNow": 0,
      "widgetFailBaseline": 1,
      "widgetFailNow": 0,
      "sample": {
        "snippet": "38px",
        "how": "min-height 를 var(--touch-min)(44px) 이상으로 올리거나, 보이는 크기는 두고 ::after 로 누르는 영역을 넓혀요"
      },
      "autoFixable": 0
    },
    {
      "id": "contrast/aa",
      "title": "글자 대비 4.5:1",
      "titleEn": "Text contrast 4.5:1",
      "summary": "글자색과 바탕색의 대비는 4.5:1 이상이어야 해요. 토큰 엔진의 대비 계산(WCAG)을 그대로 써요.",
      "summaryEn": "Text and background must have a contrast ratio of at least 4.5:1, using the token engine's WCAG calculation.",
      "why": "연한 회색 글자는 밝은 화면 밖에서 읽히지 않아요. 토큰 쪽은 엔진이 알아서 보정하지만 코드에 직접 쓴 색은 아무도 보정해 주지 않아요.",
      "whyEn": "Pale gray text is unreadable outside a bright room. The engine corrects token colors on its own, but nobody corrects a color written directly in code.",
      "severity": "error",
      "fix": "suggest",
      "how": "엔진의 `nudgeForContrast` 로 밝기만 밀어 기준을 넘기는 첫 값을 찾아 알려 줘요. 색 선택은 디자인 판단이라 자동 수정은 하지 않아요.",
      "howEn": "Uses the engine's `nudgeForContrast` to shift only lightness and reports the first value that passes. Choosing a color is a design call, so there is no auto fix.",
      "good": "color: var(--text-muted); background: var(--surface-raised)",
      "bad": "color: #b0b8c1; background: #ffffff  /* 2.0:1 */",
      "baseline": 0,
      "now": 0,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": null,
      "autoFixable": 0
    },
    {
      "id": "number/tabular",
      "title": "바뀌는 숫자는 고정폭",
      "titleEn": "Changing numbers in tabular figures",
      "summary": "금액, 퍼센트, 개수처럼 값이 바뀌는 숫자는 `tabular-nums`(고정폭 숫자)로 써요.",
      "summaryEn": "Numbers that change, such as amounts, percentages and counts, use `tabular-nums` (fixed-width figures).",
      "why": "폭이 제각각인 숫자는 값이 바뀔 때마다 글자가 좌우로 흔들려요. 세로로 쌓인 금액은 자릿수가 줄 맞춰 보여야 비교돼요.",
      "whyEn": "Proportional digits make text wobble sideways every time a value changes. Stacked amounts only compare well when the digits line up.",
      "severity": "warn",
      "fix": "auto",
      "how": "요소에 `tabular` 클래스(`font-variant-numeric: tabular-nums`)를 더해요. 부모가 이미 고정폭이면 통과예요.",
      "howEn": "Adds the `tabular` class (`font-variant-numeric: tabular-nums`) to the element. Passes if a parent is already tabular.",
      "good": "<span className=\"tabular\">{krw(balance)}</span>",
      "bad": "<span>{krw(balance)}</span>",
      "baseline": 2,
      "now": 0,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": {
        "snippet": "",
        "how": "`tabular` 클래스를 더해요"
      },
      "autoFixable": 2
    },
    {
      "id": "copy/button-noun",
      "title": "버튼 문구는 명사형",
      "titleEn": "Button labels as nouns",
      "summary": "버튼 문구는 동작을 명사로 써요. 「확인하기」가 아니라 「확인」, 「송금하기」가 아니라 「송금」이에요.",
      "summaryEn": "Write the action as a short noun: \"Confirm\", not \"Confirming\". In Korean, use the bare noun and drop the \"-hagi\" ending.",
      "why": "버튼은 짧을수록 빨리 읽혀요. 「~하기」는 같은 뜻인데 두 글자가 더 들고, 화면마다 「~하기」와 「~」가 섞이면 말투가 들쭉날쭉해져요.",
      "whyEn": "Shorter buttons read faster. Mixing the \"-hagi\" form with the bare noun makes the tone uneven from screen to screen.",
      "severity": "warn",
      "fix": "auto",
      "how": "사전에 있는 문구를 명사형으로 바꿔요. 사전에 없는 「~하기」는 알려만 주고 고치지 않아요.",
      "howEn": "Rewrites phrases found in the dictionary to the noun form. A \"-hagi\" phrase not in the dictionary is reported but not changed.",
      "good": "<Button>확인</Button>  <Button>송금</Button>",
      "bad": "<Button>확인하기</Button>  <Button>송금하기</Button>",
      "baseline": 2,
      "now": 0,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": {
        "snippet": "송금하기",
        "how": "「송금」으로 바꿔요"
      },
      "autoFixable": 2
    },
    {
      "id": "copy/haeyo",
      "title": "설명 문장은 해요체",
      "titleEn": "Descriptions in the haeyo style",
      "summary": "안내와 설명 문장은 해요체로 써요. 「~합니다」「~한다」가 아니라 「~해요」예요. 한 화면에서 말투를 섞지 않아요.",
      "summaryEn": "Write guidance and descriptions in the polite haeyo style (\"-haeyo\" endings), not the formal \"-hamnida\" or plain \"-handa\". Do not mix tones on one screen.",
      "why": "금융 앱은 딱딱해지기 쉬워요. 같은 정보도 해요체로 쓰면 가깝게 읽히고, 한 말투로 맞추면 화면이 한 사람이 쓴 것처럼 보여요.",
      "whyEn": "Finance apps get stiff easily. The same information in haeyo reads as friendly, and one tone makes a screen feel written by one person.",
      "severity": "warn",
      "fix": "manual",
      "how": "문장 끝만 바꾸는 일이 아니라 문장을 다시 읽어야 해서 자동 수정은 하지 않아요. 고칠 후보 끝맺음을 알려 줘요.",
      "howEn": "This is a sentence rewrite, not an ending swap, so there is no auto fix. It suggests candidate endings.",
      "good": "수수료는 1,000원이 들어요",
      "bad": "수수료는 1,000원이 발생합니다",
      "baseline": 0,
      "now": 0,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": null,
      "autoFixable": 0
    },
    {
      "id": "copy/hapsyo",
      "title": "설명 문장은 합쇼체 (합쇼체 앱 전용)",
      "titleEn": "Descriptions in the hapsyo style (hapsyo apps only)",
      "summary": "합쇼체로 쓰는 앱은 안내와 설명 문장을 「~합니다」「~입니다」로 끝내요. 「~해요」「~예요」를 섞지 않아요. 버튼과 라벨은 명사형 그대로예요.",
      "summaryEn": "Apps that use the formal hapsyo style end guidance and descriptions with \"-hamnida\" or \"-imnida\" and never mix in \"-haeyo\" or \"-yeyo\". Buttons and labels stay as nouns.",
      "why": "앱마다 말투가 달라요. 합쇼체로 정한 앱은 한 문장만 해요체여도 화면이 두 사람이 쓴 것처럼 보여요. `copyTone: \"hapsyo\"` 로 켜고, 이때 `copy/haeyo` 는 꺼져요.",
      "whyEn": "Each app has its own tone. In an app set to hapsyo, a single haeyo sentence makes the screen look written by two people. Turn it on with `copyTone: \"hapsyo\"`, which switches `copy/haeyo` off.",
      "severity": "warn",
      "fix": "manual",
      "how": "문장 끝만 바꾸는 일이 아니라 문장을 다시 읽어야 해서 자동 수정은 하지 않아요. 고칠 후보 끝맺음을 알려 줘요.",
      "howEn": "This is a sentence rewrite, not an ending swap, so there is no auto fix. It suggests candidate endings.",
      "good": "수수료는 1,000원이 듭니다",
      "bad": "수수료는 1,000원이 들어요",
      "baseline": 0,
      "now": 0,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": null,
      "autoFixable": 0
    },
    {
      "id": "copy/no-emdash",
      "title": "긴 줄표 금지",
      "titleEn": "No em dashes",
      "summary": "긴 줄표(U+2014)를 화면 문구, 코드, 주석, 커밋 어디에도 쓰지 않아요. 쉼표, 하이픈, 괄호로 바꿔요.",
      "summaryEn": "Never use the em dash (U+2014) in screen copy, code, comments or commits. Use a comma, hyphen or parentheses instead.",
      "why": "긴 줄표는 문장을 기계가 쓴 것처럼 보이게 해요. 쓰지 않는 쪽으로 한 번 정하면 더 이상 고민할 일이 없어요.",
      "whyEn": "An em dash makes text look machine-written. Deciding once not to use it removes the question for good.",
      "severity": "warn",
      "fix": "auto",
      "how": "앞뒤 띄어쓰기를 포함한 긴 줄표를 쉼표와 공백(`, `)으로 바꿔요.",
      "howEn": "Replaces the em dash, with the spaces around it, by a comma and a space (`, `).",
      "good": "수수료가 없어요, 바로 도착해요",
      "bad": "수수료가 없어요 (U+2014) 바로 도착해요, 처럼 두 문장 사이에 긴 줄표를 넣은 문장",
      "baseline": 0,
      "now": 0,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": null,
      "autoFixable": 0
    },
    {
      "id": "a11y/label",
      "title": "아이콘 버튼과 입력창에는 이름",
      "titleEn": "Icon buttons and inputs need a name",
      "summary": "아이콘만 있는 버튼과 입력창에는 `aria-label` 을 달아요. 화면에 글자가 없어도 읽어 주는 이름이 있어야 해요. placeholder 는 이름이 아니에요.",
      "summaryEn": "Icon-only buttons and inputs need an `aria-label`. Even with no text on screen, they need a name a screen reader can read. A placeholder is not a name.",
      "why": "스크린 리더는 아이콘을 읽지 못해요. 이름이 없으면 「버튼」이라고만 나와서 무엇을 누르는지 알 수 없어요.",
      "whyEn": "Screen readers cannot read an icon. With no name they just say \"button\", so nobody can tell what it does.",
      "severity": "error",
      "fix": "suggest",
      "how": "버튼이 하는 일을 명사로 `aria-label` 에 적어요. 이름은 동작을 알아야 정할 수 있어서 자동 수정은 하지 않아요.",
      "howEn": "Write what the button does as a noun in `aria-label`. The name depends on what the action is, so there is no auto fix.",
      "good": "<button aria-label=\"링크 복사\"><Link20Regular /></button>",
      "bad": "<button><Link20Regular /></button>",
      "baseline": 0,
      "now": 0,
      "widgetBaseline": 0,
      "widgetNow": 0,
      "widgetFailBaseline": 0,
      "widgetFailNow": 0,
      "sample": null,
      "autoFixable": 0
    }
  ],
  "board": {
    "srcFiles": 229,
    "baselineFiles": 42,
    "baselineTotal": 116,
    "nowTotal": 4,
    "widgetFiles": 39,
    "widgetBaselineTotal": 57,
    "widgetNowTotal": 0,
    "widgets": [
      {
        "name": "apps/flight-board",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "apps/kana-quiz",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "apps/neighborhood-prices",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "apps/run-metronome",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "apps/star-card",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "daily/music",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "daily/sleep",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "daily/smart-home",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "daily/steps",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "daily/weather",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/account-balance",
        "baseline": 8,
        "now": 0
      },
      {
        "name": "finance/card-perks",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/cash-flow",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/credit-score",
        "baseline": 6,
        "now": 0
      },
      {
        "name": "finance/dividend-calendar",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/fraud-alert",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/frequent-send",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/fx-transfer",
        "baseline": 6,
        "now": 0
      },
      {
        "name": "finance/loan-repay",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/pension-growth",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/portfolio-rebalance",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/savings-goal",
        "baseline": 9,
        "now": 0
      },
      {
        "name": "finance/spend-calendar",
        "baseline": 4,
        "now": 0
      },
      {
        "name": "finance/spending",
        "baseline": 5,
        "now": 0
      },
      {
        "name": "finance/split-bill",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/subscriptions",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/tax-refund",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "finance/upcoming-bills",
        "baseline": 9,
        "now": 0
      },
      {
        "name": "finance/watchlist",
        "baseline": 4,
        "now": 0
      },
      {
        "name": "shop/cart",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "shop/delivery",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "shop/live",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "shop/perk",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "shop/price",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "work/deploy-pipeline",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "work/inquiry-queue",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "work/live-metrics",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "work/service-status",
        "baseline": 0,
        "now": 0
      },
      {
        "name": "work/task-board",
        "baseline": 0,
        "now": 0
      }
    ],
    "matrix": {
      "baseline": [
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          3,
          0,
          2,
          3,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          2,
          4,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          1,
          5,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          4,
          0,
          2,
          3,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          1,
          2,
          1,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          2,
          3,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          4,
          5,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          2,
          2,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ]
      ],
      "now": [
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ],
        [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0
        ]
      ]
    },
    "nowSummary": {
      "violations": 4,
      "errors": 4,
      "warnings": 0,
      "fixable": 0,
      "byRule": {
        "color/token-only": 1,
        "token/exists": 3
      },
      "suppressed": 0,
      "suppressedByRule": {}
    }
  },
  "fixture": {
    "before": {
      "elements": [
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "p",
          "text": "받는 분"
        },
        {
          "tag": "p",
          "text": "이서아 · 새온은행 100"
        },
        {
          "tag": "p",
          "text": "보낼 금액"
        },
        {
          "tag": "div",
          "text": "원"
        },
        {
          "tag": "p",
          "text": "수수료 0원 · 오늘 안에"
        },
        {
          "tag": "input",
          "text": ""
        },
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "button",
          "text": "다음으로"
        },
        {
          "tag": "button",
          "text": "송금하기"
        },
        {
          "tag": "button",
          "text": ""
        },
        {
          "tag": "svg",
          "text": ""
        },
        {
          "tag": "path",
          "text": ""
        },
        {
          "tag": "p",
          "text": "송금 후에는 취소할 수 없"
        }
      ],
      "violations": [
        {
          "line": 5,
          "col": 32,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #f4f4f4 를 직접 썼어요",
          "messageEn": "Color value #f4f4f4 is written directly in code",
          "how": "var(--surface-sunken)(#f4f4f4)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--surface-sunken) (#f4f4f4). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 0
        },
        {
          "line": 5,
          "col": 52,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 13px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 13px is not a multiple of 4",
          "how": "12px 로 바꿔요",
          "howEn": "Replace with 12px",
          "fixable": true,
          "element": 0
        },
        {
          "line": 5,
          "col": 79,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #222222 를 직접 썼어요",
          "messageEn": "Color value #222222 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-default)(#0e0e0e)예요. 조금 달라 보여요. 확인 뒤 바꿔요.",
          "howEn": "The nearest token is var(--text-default) (#0e0e0e). It looks a little different. Check before changing.",
          "fixable": false,
          "element": 0
        },
        {
          "line": 6,
          "col": 34,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #ffffff 를 직접 썼어요",
          "messageEn": "Color value #ffffff is written directly in code",
          "how": "var(--surface-canvas)(#ffffff)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--surface-canvas) (#ffffff). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 1
        },
        {
          "line": 6,
          "col": 71,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 18px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 18px is not a multiple of 4",
          "how": "20px 로 바꿔요",
          "howEn": "Replace with 20px",
          "fixable": true,
          "element": 1
        },
        {
          "line": 7,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #999999 와 바탕 var(--surface-raised) 의 대비가 2.85:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #999999 on background var(--surface-raised) has a contrast of 2.85:1, under the 4.5:1 needed",
          "how": "글자를 #757575 쯤으로 바꿔요(4.61:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Change the text to about #757575 (4.61:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 2
        },
        {
          "line": 7,
          "col": 31,
          "rule": "type/scale",
          "severity": "error",
          "message": "글자 크기 13px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요",
          "messageEn": "Font size 13px is not in the type scale (12, 14, 16, 18, 22, 24, 28, 30, 34, 36)",
          "how": "14px(var(--text-sm)) 로 바꿔요",
          "howEn": "Replace with 14px (var(--text-sm))",
          "fixable": true,
          "element": 2
        },
        {
          "line": 7,
          "col": 43,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #999999 를 직접 썼어요",
          "messageEn": "Color value #999999 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-subtle)(#6c6c6c)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-subtle) (#6c6c6c), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 2
        },
        {
          "line": 8,
          "col": 31,
          "rule": "type/scale",
          "severity": "error",
          "message": "글자 크기 15px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요",
          "messageEn": "Font size 15px is not in the type scale (12, 14, 16, 18, 22, 24, 28, 30, 34, 36)",
          "how": "16px(var(--text-base)) 로 바꿔요",
          "howEn": "Replace with 16px (var(--text-base))",
          "fixable": true,
          "element": 3
        },
        {
          "line": 8,
          "col": 61,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 5px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 5px is not a multiple of 4",
          "how": "4px 로 바꿔요",
          "howEn": "Replace with 4px",
          "fixable": true,
          "element": 3
        },
        {
          "line": 8,
          "col": 67,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 14px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 14px is not a multiple of 4",
          "how": "16px 로 바꿔요",
          "howEn": "Replace with 16px",
          "fixable": true,
          "element": 3
        },
        {
          "line": 9,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #999999 와 바탕 var(--surface-raised) 의 대비가 2.85:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #999999 on background var(--surface-raised) has a contrast of 2.85:1, under the 4.5:1 needed",
          "how": "글자를 #757575 쯤으로 바꿔요(4.61:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Change the text to about #757575 (4.61:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 4
        },
        {
          "line": 9,
          "col": 31,
          "rule": "type/scale",
          "severity": "error",
          "message": "글자 크기 13px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요",
          "messageEn": "Font size 13px is not in the type scale (12, 14, 16, 18, 22, 24, 28, 30, 34, 36)",
          "how": "14px(var(--text-sm)) 로 바꿔요",
          "howEn": "Replace with 14px (var(--text-sm))",
          "fixable": true,
          "element": 4
        },
        {
          "line": 9,
          "col": 43,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #999999 를 직접 썼어요",
          "messageEn": "Color value #999999 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-subtle)(#6c6c6c)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-subtle) (#6c6c6c), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 4
        },
        {
          "line": 10,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #111111 와 바탕 var(--surface-raised) 의 대비가 1.11:1 로 기준 3:1 에 못 미쳐요 (어두운 모드)",
          "messageEn": "Text #111111 on background var(--surface-raised) has a contrast of 1.11:1, under the 3:1 needed (dark mode)",
          "how": "글자를 어둡게 해도 기준에 못 미쳐서 바탕을 밝게 해요(#626262 쯤, 3.10:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Changing the text cannot reach the target, so make the background lighter (about #626262, 3.10:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 5
        },
        {
          "line": 10,
          "col": 13,
          "rule": "number/tabular",
          "severity": "warn",
          "message": "바뀌는 숫자를 보여 주는 <div> 가 고정폭 숫자(tabular-nums)가 아니에요",
          "messageEn": "<div> shows a changing number but is not in tabular figures (tabular-nums)",
          "how": "`tabular` 클래스를 더해요",
          "howEn": "Add the `tabular` class",
          "fixable": true,
          "element": 5
        },
        {
          "line": 10,
          "col": 62,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #111111 를 직접 썼어요",
          "messageEn": "Color value #111111 is written directly in code",
          "how": "var(--text-default)(#0e0e0e)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--text-default) (#0e0e0e). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 5
        },
        {
          "line": 11,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #bbbbbb 와 바탕 #ffffff 의 대비가 1.92:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #bbbbbb on background #ffffff has a contrast of 1.92:1, under the 4.5:1 needed",
          "how": "글자를 #757575 쯤으로 바꿔요(4.61:1).",
          "howEn": "Change the text to about #757575 (4.61:1).",
          "fixable": false,
          "element": 6
        },
        {
          "line": 11,
          "col": 31,
          "rule": "type/scale",
          "severity": "error",
          "message": "글자 크기 11px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요",
          "messageEn": "Font size 11px is not in the type scale (12, 14, 16, 18, 22, 24, 28, 30, 34, 36)",
          "how": "12px(var(--text-xs)) 로 바꿔요",
          "howEn": "Replace with 12px (var(--text-xs))",
          "fixable": true,
          "element": 6
        },
        {
          "line": 11,
          "col": 43,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #bbbbbb 를 직접 썼어요",
          "messageEn": "Color value #bbbbbb is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-inverse)(#f4f4f4)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-inverse) (#f4f4f4), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 6
        },
        {
          "line": 11,
          "col": 66,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #ffffff 를 직접 썼어요",
          "messageEn": "Color value #ffffff is written directly in code",
          "how": "var(--surface-canvas)(#ffffff)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--surface-canvas) (#ffffff). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 6
        },
        {
          "line": 11,
          "col": 85,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 6px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 6px is not a multiple of 4",
          "how": "8px 로 바꿔요",
          "howEn": "Replace with 8px",
          "fixable": true,
          "element": 6
        },
        {
          "line": 13,
          "col": 7,
          "rule": "a11y/label",
          "severity": "error",
          "message": "입력 요소 <input> 에 이름이 없어요 (placeholder 는 이름이 아니에요)",
          "messageEn": "Input <input> has no name (a placeholder is not a name)",
          "how": "`aria-label` 을 달거나 <label htmlFor> 와 `id` 로 이어요. 예: aria-label=\"메모\"",
          "howEn": "Add an `aria-label`, or link a <label htmlFor> to its `id`, for example aria-label=\"Memo\"",
          "fixable": false,
          "element": 7
        },
        {
          "line": 13,
          "col": 103,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 10px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 10px is not a multiple of 4",
          "how": "12px 로 바꿔요",
          "howEn": "Replace with 12px",
          "fixable": true,
          "element": 7
        },
        {
          "line": 13,
          "col": 124,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 13px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 13px is not a multiple of 4",
          "how": "12px 로 바꿔요",
          "howEn": "Replace with 12px",
          "fixable": true,
          "element": 7
        },
        {
          "line": 14,
          "col": 43,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 6px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 6px is not a multiple of 4",
          "how": "8px 로 바꿔요",
          "howEn": "Replace with 8px",
          "fixable": true,
          "element": 8
        },
        {
          "line": 15,
          "col": 9,
          "rule": "touch/min-44",
          "severity": "error",
          "message": "버튼 높이가 36px 라 손가락으로 누르기 어려워요",
          "messageEn": "The button is 36px tall, which is hard to press with a finger",
          "how": "44px 이상으로 키우거나, 보이는 크기는 두고 `hit-44` 로 누르는 영역만 44px 로 넓혀요. (`min-h-11`) 이 규칙이 안 맞는 화면이면 ds-lint.config.json 의 ruleScopes 에 {\"touch/min-44\": [\"src/mobile/**\"]} 처럼 적용할 폴더만 적어요.",
          "howEn": "Raise it to 44px or more, or keep the visible size and widen only the tap area to 44px with `hit-44`. (`min-h-11`) If this rule does not fit a screen, list only the folders it should apply to in ruleScopes of ds-lint.config.json, for example {\"touch/min-44\": [\"src/mobile/**\"]}.",
          "fixable": false,
          "element": 9
        },
        {
          "line": 15,
          "col": 78,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #eeeeee 를 직접 썼어요",
          "messageEn": "Color value #eeeeee is written directly in code",
          "how": "var(--surface-sunken)(#f4f4f4)로 바꿔요. 눈으로는 거의 같아요. 같은 파일의 다른 색(#f4f4f4)도 이 토큰으로 모여서 자동으로 바꾸지 않아요.",
          "howEn": "Replace with var(--surface-sunken) (#f4f4f4). It looks almost the same. Another color in this file (#f4f4f4) also maps to this token, so it is not changed automatically.",
          "fixable": false,
          "element": 9
        },
        {
          "line": 15,
          "col": 133,
          "rule": "copy/button-noun",
          "severity": "warn",
          "message": "버튼 문구 「다음으로」가 「~하기」 꼴이에요",
          "messageEn": "Button label \"다음으로\" uses the \"-hagi\" form",
          "how": "「다음」으로 바꿔요",
          "howEn": "Replace with \"다음\"",
          "fixable": true,
          "element": 9
        },
        {
          "line": 16,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #8fb2ff 와 바탕 #2b6cff 의 대비가 2.13:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #8fb2ff on background #2b6cff has a contrast of 2.13:1, under the 4.5:1 needed",
          "how": "글자를 밝게 해도 기준에 못 미쳐서 바탕을 어둡게 해요(#0033b6 쯤, 4.64:1).",
          "howEn": "Changing the text cannot reach the target, so make the background darker (about #0033b6, 4.64:1).",
          "fixable": false,
          "element": 10
        },
        {
          "line": 16,
          "col": 9,
          "rule": "touch/min-44",
          "severity": "error",
          "message": "버튼 높이가 32px 라 손가락으로 누르기 어려워요",
          "messageEn": "The button is 32px tall, which is hard to press with a finger",
          "how": "44px 이상으로 키우거나, 보이는 크기는 두고 `hit-44` 로 누르는 영역만 44px 로 넓혀요. (`min-h-11`) 이 규칙이 안 맞는 화면이면 ds-lint.config.json 의 ruleScopes 에 {\"touch/min-44\": [\"src/mobile/**\"]} 처럼 적용할 폴더만 적어요.",
          "howEn": "Raise it to 44px or more, or keep the visible size and widen only the tap area to 44px with `hit-44`. (`min-h-11`) If this rule does not fit a screen, list only the folders it should apply to in ruleScopes of ds-lint.config.json, for example {\"touch/min-44\": [\"src/mobile/**\"]}.",
          "fixable": false,
          "element": 10
        },
        {
          "line": 16,
          "col": 78,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #2b6cff 를 직접 썼어요",
          "messageEn": "Color value #2b6cff is written directly in code",
          "how": "가장 가까운 토큰은 var(--surface-sunken)(#f4f4f4)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--surface-sunken) (#f4f4f4), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 10
        },
        {
          "line": 16,
          "col": 96,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #8fb2ff 를 직접 썼어요",
          "messageEn": "Color value #8fb2ff is written directly in code",
          "how": "가장 가까운 토큰은 var(--series-6-text)(#4776c3)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--series-6-text) (#4776c3), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 10
        },
        {
          "line": 16,
          "col": 168,
          "rule": "copy/button-noun",
          "severity": "warn",
          "message": "버튼 문구 「송금하기」가 「~하기」 꼴이에요",
          "messageEn": "Button label \"송금하기\" uses the \"-hagi\" form",
          "how": "「송금」으로 바꿔요",
          "howEn": "Replace with \"송금\"",
          "fixable": true,
          "element": 10
        },
        {
          "line": 18,
          "col": 7,
          "rule": "a11y/label",
          "severity": "error",
          "message": "글자가 없는 버튼 <button> 에 이름(aria-label)이 없어요",
          "messageEn": "Button <button> with no text has no name (aria-label)",
          "how": "버튼이 하는 일을 명사로 `aria-label` 에 적어요. 예: aria-label=\"링크 복사\"",
          "howEn": "Write what the button does as a noun in `aria-label`, for example aria-label=\"Copy link\"",
          "fixable": false,
          "element": 11
        },
        {
          "line": 18,
          "col": 49,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 10px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 10px is not a multiple of 4",
          "how": "12px 로 바꿔요",
          "howEn": "Replace with 12px",
          "fixable": true,
          "element": 11
        },
        {
          "line": 19,
          "col": 96,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #333333 를 직접 썼어요",
          "messageEn": "Color value #333333 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-muted)(#525252)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-muted) (#525252), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 13
        },
        {
          "line": 21,
          "col": 7,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #777777 와 바탕 var(--surface-raised) 의 대비가 3.81:1 로 기준 4.5:1 에 못 미쳐요 (어두운 모드)",
          "messageEn": "Text #777777 on background var(--surface-raised) has a contrast of 3.81:1, under the 4.5:1 needed (dark mode)",
          "how": "글자를 #868686 쯤으로 바꿔요(4.68:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Change the text to about #868686 (4.68:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 14
        },
        {
          "line": 21,
          "col": 29,
          "rule": "type/scale",
          "severity": "error",
          "message": "글자 크기 11px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요",
          "messageEn": "Font size 11px is not in the type scale (12, 14, 16, 18, 22, 24, 28, 30, 34, 36)",
          "how": "12px(var(--text-xs)) 로 바꿔요",
          "howEn": "Replace with 12px (var(--text-xs))",
          "fixable": true,
          "element": 14
        },
        {
          "line": 21,
          "col": 41,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #777777 를 직접 썼어요",
          "messageEn": "Color value #777777 is written directly in code",
          "how": "var(--text-subtle)(#6c6c6c)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--text-subtle) (#6c6c6c). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 14
        },
        {
          "line": 21,
          "col": 60,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 10px 는 4의 배수가 아니에요",
          "messageEn": "Spacing 10px is not a multiple of 4",
          "how": "12px 로 바꿔요",
          "howEn": "Replace with 12px",
          "fixable": true,
          "element": 14
        },
        {
          "line": 21,
          "col": 73,
          "rule": "copy/haeyo",
          "severity": "warn",
          "message": "설명 문장 「송금 후에는 취소할 수 없습니다.」이 해요체가 아니에요",
          "messageEn": "The sentence ending \"송금 후에는 취소할 수 없습니다.\" is not in the haeyo style",
          "how": "~해요, ~예요 로 끝내요",
          "howEn": "End it with a haeyo ending (-haeyo, -yeyo)",
          "fixable": false,
          "element": 14
        }
      ]
    },
    "after": {
      "elements": [
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "p",
          "text": "받는 분"
        },
        {
          "tag": "p",
          "text": "이서아 · 새온은행 100"
        },
        {
          "tag": "p",
          "text": "보낼 금액"
        },
        {
          "tag": "div",
          "text": "원"
        },
        {
          "tag": "p",
          "text": "수수료 0원 · 오늘 안에"
        },
        {
          "tag": "input",
          "text": ""
        },
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "button",
          "text": "다음"
        },
        {
          "tag": "button",
          "text": "송금"
        },
        {
          "tag": "button",
          "text": ""
        },
        {
          "tag": "svg",
          "text": ""
        },
        {
          "tag": "path",
          "text": ""
        },
        {
          "tag": "p",
          "text": "송금 후에는 취소할 수 없"
        }
      ],
      "violations": [
        {
          "line": 5,
          "col": 32,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #f4f4f4 를 직접 썼어요",
          "messageEn": "Color value #f4f4f4 is written directly in code",
          "how": "var(--surface-sunken)(#f4f4f4)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--surface-sunken) (#f4f4f4). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 0
        },
        {
          "line": 5,
          "col": 79,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #222222 를 직접 썼어요",
          "messageEn": "Color value #222222 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-default)(#0e0e0e)예요. 조금 달라 보여요. 확인 뒤 바꿔요.",
          "howEn": "The nearest token is var(--text-default) (#0e0e0e). It looks a little different. Check before changing.",
          "fixable": false,
          "element": 0
        },
        {
          "line": 6,
          "col": 34,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #ffffff 를 직접 썼어요",
          "messageEn": "Color value #ffffff is written directly in code",
          "how": "var(--surface-canvas)(#ffffff)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--surface-canvas) (#ffffff). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 1
        },
        {
          "line": 7,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #999999 와 바탕 var(--surface-raised) 의 대비가 2.85:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #999999 on background var(--surface-raised) has a contrast of 2.85:1, under the 4.5:1 needed",
          "how": "글자를 #757575 쯤으로 바꿔요(4.61:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Change the text to about #757575 (4.61:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 2
        },
        {
          "line": 7,
          "col": 43,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #999999 를 직접 썼어요",
          "messageEn": "Color value #999999 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-subtle)(#6c6c6c)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-subtle) (#6c6c6c), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 2
        },
        {
          "line": 9,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #999999 와 바탕 var(--surface-raised) 의 대비가 2.85:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #999999 on background var(--surface-raised) has a contrast of 2.85:1, under the 4.5:1 needed",
          "how": "글자를 #757575 쯤으로 바꿔요(4.61:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Change the text to about #757575 (4.61:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 4
        },
        {
          "line": 9,
          "col": 43,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #999999 를 직접 썼어요",
          "messageEn": "Color value #999999 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-subtle)(#6c6c6c)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-subtle) (#6c6c6c), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 4
        },
        {
          "line": 10,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #111111 와 바탕 var(--surface-raised) 의 대비가 1.11:1 로 기준 3:1 에 못 미쳐요 (어두운 모드)",
          "messageEn": "Text #111111 on background var(--surface-raised) has a contrast of 1.11:1, under the 3:1 needed (dark mode)",
          "how": "글자를 어둡게 해도 기준에 못 미쳐서 바탕을 밝게 해요(#626262 쯤, 3.10:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Changing the text cannot reach the target, so make the background lighter (about #626262, 3.10:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 5
        },
        {
          "line": 10,
          "col": 82,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #111111 를 직접 썼어요",
          "messageEn": "Color value #111111 is written directly in code",
          "how": "var(--text-default)(#0e0e0e)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--text-default) (#0e0e0e). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 5
        },
        {
          "line": 11,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #bbbbbb 와 바탕 #ffffff 의 대비가 1.92:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #bbbbbb on background #ffffff has a contrast of 1.92:1, under the 4.5:1 needed",
          "how": "글자를 #757575 쯤으로 바꿔요(4.61:1).",
          "howEn": "Change the text to about #757575 (4.61:1).",
          "fixable": false,
          "element": 6
        },
        {
          "line": 11,
          "col": 43,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #bbbbbb 를 직접 썼어요",
          "messageEn": "Color value #bbbbbb is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-inverse)(#f4f4f4)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-inverse) (#f4f4f4), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 6
        },
        {
          "line": 11,
          "col": 66,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #ffffff 를 직접 썼어요",
          "messageEn": "Color value #ffffff is written directly in code",
          "how": "var(--surface-canvas)(#ffffff)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--surface-canvas) (#ffffff). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 6
        },
        {
          "line": 13,
          "col": 7,
          "rule": "a11y/label",
          "severity": "error",
          "message": "입력 요소 <input> 에 이름이 없어요 (placeholder 는 이름이 아니에요)",
          "messageEn": "Input <input> has no name (a placeholder is not a name)",
          "how": "`aria-label` 을 달거나 <label htmlFor> 와 `id` 로 이어요. 예: aria-label=\"메모\"",
          "howEn": "Add an `aria-label`, or link a <label htmlFor> to its `id`, for example aria-label=\"Memo\"",
          "fixable": false,
          "element": 7
        },
        {
          "line": 15,
          "col": 9,
          "rule": "touch/min-44",
          "severity": "error",
          "message": "버튼 높이가 36px 라 손가락으로 누르기 어려워요",
          "messageEn": "The button is 36px tall, which is hard to press with a finger",
          "how": "44px 이상으로 키우거나, 보이는 크기는 두고 `hit-44` 로 누르는 영역만 44px 로 넓혀요. (`min-h-11`) 이 규칙이 안 맞는 화면이면 ds-lint.config.json 의 ruleScopes 에 {\"touch/min-44\": [\"src/mobile/**\"]} 처럼 적용할 폴더만 적어요.",
          "howEn": "Raise it to 44px or more, or keep the visible size and widen only the tap area to 44px with `hit-44`. (`min-h-11`) If this rule does not fit a screen, list only the folders it should apply to in ruleScopes of ds-lint.config.json, for example {\"touch/min-44\": [\"src/mobile/**\"]}.",
          "fixable": false,
          "element": 9
        },
        {
          "line": 15,
          "col": 78,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #eeeeee 를 직접 썼어요",
          "messageEn": "Color value #eeeeee is written directly in code",
          "how": "var(--surface-sunken)(#f4f4f4)로 바꿔요. 눈으로는 거의 같아요. 같은 파일의 다른 색(#f4f4f4)도 이 토큰으로 모여서 자동으로 바꾸지 않아요.",
          "howEn": "Replace with var(--surface-sunken) (#f4f4f4). It looks almost the same. Another color in this file (#f4f4f4) also maps to this token, so it is not changed automatically.",
          "fixable": false,
          "element": 9
        },
        {
          "line": 16,
          "col": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #8fb2ff 와 바탕 #2b6cff 의 대비가 2.13:1 로 기준 4.5:1 에 못 미쳐요",
          "messageEn": "Text #8fb2ff on background #2b6cff has a contrast of 2.13:1, under the 4.5:1 needed",
          "how": "글자를 밝게 해도 기준에 못 미쳐서 바탕을 어둡게 해요(#0033b6 쯤, 4.64:1).",
          "howEn": "Changing the text cannot reach the target, so make the background darker (about #0033b6, 4.64:1).",
          "fixable": false,
          "element": 10
        },
        {
          "line": 16,
          "col": 9,
          "rule": "touch/min-44",
          "severity": "error",
          "message": "버튼 높이가 32px 라 손가락으로 누르기 어려워요",
          "messageEn": "The button is 32px tall, which is hard to press with a finger",
          "how": "44px 이상으로 키우거나, 보이는 크기는 두고 `hit-44` 로 누르는 영역만 44px 로 넓혀요. (`min-h-11`) 이 규칙이 안 맞는 화면이면 ds-lint.config.json 의 ruleScopes 에 {\"touch/min-44\": [\"src/mobile/**\"]} 처럼 적용할 폴더만 적어요.",
          "howEn": "Raise it to 44px or more, or keep the visible size and widen only the tap area to 44px with `hit-44`. (`min-h-11`) If this rule does not fit a screen, list only the folders it should apply to in ruleScopes of ds-lint.config.json, for example {\"touch/min-44\": [\"src/mobile/**\"]}.",
          "fixable": false,
          "element": 10
        },
        {
          "line": 16,
          "col": 78,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #2b6cff 를 직접 썼어요",
          "messageEn": "Color value #2b6cff is written directly in code",
          "how": "가장 가까운 토큰은 var(--surface-sunken)(#f4f4f4)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--surface-sunken) (#f4f4f4), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 10
        },
        {
          "line": 16,
          "col": 96,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #8fb2ff 를 직접 썼어요",
          "messageEn": "Color value #8fb2ff is written directly in code",
          "how": "가장 가까운 토큰은 var(--series-6-text)(#4776c3)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--series-6-text) (#4776c3), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 10
        },
        {
          "line": 18,
          "col": 7,
          "rule": "a11y/label",
          "severity": "error",
          "message": "글자가 없는 버튼 <button> 에 이름(aria-label)이 없어요",
          "messageEn": "Button <button> with no text has no name (aria-label)",
          "how": "버튼이 하는 일을 명사로 `aria-label` 에 적어요. 예: aria-label=\"링크 복사\"",
          "howEn": "Write what the button does as a noun in `aria-label`, for example aria-label=\"Copy link\"",
          "fixable": false,
          "element": 11
        },
        {
          "line": 19,
          "col": 96,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #333333 를 직접 썼어요",
          "messageEn": "Color value #333333 is written directly in code",
          "how": "가장 가까운 토큰은 var(--text-muted)(#525252)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "howEn": "The nearest token is var(--text-muted) (#525252), but it looks different, so it is not changed automatically. If the color is not a token, create the token first; if it is, pick the one that fits the role.",
          "fixable": false,
          "element": 13
        },
        {
          "line": 21,
          "col": 7,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #777777 와 바탕 var(--surface-raised) 의 대비가 3.81:1 로 기준 4.5:1 에 못 미쳐요 (어두운 모드)",
          "messageEn": "Text #777777 on background var(--surface-raised) has a contrast of 3.81:1, under the 4.5:1 needed (dark mode)",
          "how": "글자를 #868686 쯤으로 바꿔요(4.68:1). 또는 글자를 var(--text-subtle)로 바꿔요(5.25:1).",
          "howEn": "Change the text to about #868686 (4.68:1). Or change the text to var(--text-subtle) (5.25:1).",
          "fixable": false,
          "element": 14
        },
        {
          "line": 21,
          "col": 41,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #777777 를 직접 썼어요",
          "messageEn": "Color value #777777 is written directly in code",
          "how": "var(--text-subtle)(#6c6c6c)로 바꿔요. 눈으로는 거의 같아요. 이것만 바꾸면 글자가 잘 안 보이게 돼서 자동으로 바꾸지 않아요. 글자색과 바탕을 함께 바꿔요.",
          "howEn": "Replace with var(--text-subtle) (#6c6c6c). It looks almost the same. Changing only this would make text hard to read, so it is not changed automatically. Change the text color and background together.",
          "fixable": false,
          "element": 14
        },
        {
          "line": 21,
          "col": 73,
          "rule": "copy/haeyo",
          "severity": "warn",
          "message": "설명 문장 「송금 후에는 취소할 수 없습니다.」이 해요체가 아니에요",
          "messageEn": "The sentence ending \"송금 후에는 취소할 수 없습니다.\" is not in the haeyo style",
          "how": "~해요, ~예요 로 끝내요",
          "howEn": "End it with a haeyo ending (-haeyo, -yeyo)",
          "fixable": false,
          "element": 14
        }
      ]
    },
    "final": {
      "elements": [
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "h2",
          "text": "송금 확인"
        },
        {
          "tag": "button",
          "text": ""
        },
        {
          "tag": "svg",
          "text": ""
        },
        {
          "tag": "path",
          "text": ""
        },
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "p",
          "text": "받는 분"
        },
        {
          "tag": "p",
          "text": "이서아 · 새온은행 100"
        },
        {
          "tag": "p",
          "text": "보낼 금액"
        },
        {
          "tag": "div",
          "text": "원"
        },
        {
          "tag": "p",
          "text": "수수료 0원 · 오늘 안에"
        },
        {
          "tag": "input",
          "text": ""
        },
        {
          "tag": "div",
          "text": ""
        },
        {
          "tag": "button",
          "text": "취소"
        },
        {
          "tag": "button",
          "text": "송금"
        },
        {
          "tag": "p",
          "text": "송금 후에는 취소할 수 없"
        }
      ],
      "violations": []
    }
  },
  "hook": {
    "violating": {
      "code": 2,
      "stderr": "ds-lint: src/_hook_probe.tsx 에 규칙 위반 6건이 있어요 (자동 수정 3건).\n- src/_hook_probe.tsx:2 contrast/aa 글자 #999999 와 바탕 var(--surface-raised) 의 대비가 2.85:1 이에요 (밝은 모드, 기준 4.5:1) -> 글자를 #757575 쯤으로 바꾸거나 토큰(--text-muted 등)을 써요\n- src/_hook_probe.tsx:2 touch/min-44 누르는 요소 <button> 의 높이가 32px 예요 (44px 미만) -> 높이를 `min-h-11` 로 올리거나, 보이는 크기는 두고 `hit-44` 로 누르는 영역만 넓혀요\n- src/_hook_probe.tsx:2 type/scale 글자 크기 13px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요 -> 14px(var(--text-sm)) 로 바꿔요 [자동 수정]\n- src/_hook_probe.tsx:2 color/token-only 색 값 #999999 을 코드에 직접 썼어요 -> 가장 가까운 토큰 var(--text-subtle)(#6c6c6c)도 색이 많이 달라요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.\n- src/_hook_probe.tsx:2 space/scale 간격 13px 는 4의 배수가 아니에요 -> 12px 로 바꿔요 [자동 수정]\n- src/_hook_probe.tsx:3 copy/button-noun 버튼 문구 「확인하기」가 「~하기」 꼴이에요 -> 「확인」으로 바꿔요 [자동 수정]\n자동 수정은 `pnpm ds-lint --fix src/_hook_probe.tsx` 로 해요. 나머지는 안내대로 고치고, 위반이 0건이 될 때까지 다시 확인해요.",
      "input": "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"/path/to/harness/src/_hook_probe.tsx\"},\"cwd\":\"/path/to/harness\"}"
    },
    "clean": {
      "code": 0,
      "stderr": "",
      "input": "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"/path/to/harness/src/_hook_probe.tsx\"},\"cwd\":\"/path/to/harness\"}"
    }
  }
} as const;
