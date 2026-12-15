// scripts/infra-snapshot.ts 가 만든 파일이에요. 직접 고치지 않아요. 다시 만들기: pnpm infra:snapshot
export const INFRA = {
  "stats": {
    "rules": 12,
    "components": 77,
    "tokens": 172,
    "tools": 7
  },
  "tools": [
    {
      "name": "list_rules",
      "title": "규칙 목록",
      "description": "디자인 규칙 전체를 한 줄씩 돌려줘요. 아이디, 분류, 제목, 요약, 심각도, 고치는 방식이에요.",
      "args": []
    },
    {
      "name": "get_rule",
      "title": "규칙 한 개",
      "description": "규칙 하나의 전문이에요. 이유, 고치는 법, 좋은 예, 나쁜 예, 예외 표시까지 담겨 있어요.",
      "args": [
        {
          "name": "id",
          "type": "string",
          "required": true,
          "doc": "규칙 아이디. 예: color/token-only"
        }
      ]
    },
    {
      "name": "get_tokens",
      "title": "토큰 계산",
      "description": "이 프로젝트에 자기 토큰(CSS 변수, tailwind.config, DESIGN.md)이 있으면 그 토큰을 돌려줘요. Fettle 레포에서는 다이얼 값으로 토큰 엔진을 돌려 CSS 변수를 돌려주고(다이얼을 안 주면 기본 토큰), 대비를 맞추려고 엔진이 밀어 준 토큰도 함께 알려요.",
      "args": [
        {
          "name": "dials",
          "type": "object",
          "required": false,
          "doc": "다이얼 값. 안 준 것은 기본값이에요"
        },
        {
          "name": "prefix",
          "type": "string",
          "required": false,
          "doc": "이 접두로 시작하는 변수만. 예: --button-"
        }
      ]
    },
    {
      "name": "list_components",
      "title": "컴포넌트 목록",
      "description": "화면을 만들 때 쓰는 공통 컴포넌트 목록이에요. 소스에서 뽑아서 늘 최신이에요.",
      "args": []
    },
    {
      "name": "get_component",
      "title": "컴포넌트 한 개",
      "description": "컴포넌트의 props, 기본값, 쓰는 토큰, 사용 예예요. 모두 소스에서 뽑아요.",
      "args": [
        {
          "name": "name",
          "type": "string",
          "required": true,
          "doc": "컴포넌트 이름. 예: Button"
        }
      ]
    },
    {
      "name": "lint_code",
      "title": "코드 검사",
      "description": "코드 문자열에 ds-lint 를 돌려 위반 목록과 점수를 돌려줘요. 파일을 쓰지 않아요. 점수는 100 에서 오류 5점, 경고 2점씩 빼요.",
      "args": [
        {
          "name": "code",
          "type": "string",
          "required": true,
          "doc": "검사할 코드"
        },
        {
          "name": "filename",
          "type": "string",
          "required": false,
          "doc": "확장자로 언어를 정해요. 기본 snippet.tsx"
        }
      ]
    },
    {
      "name": "suggest_fix",
      "title": "자동 수정 제안",
      "description": "ds-lint --fix 가 하는 자동 수정을 코드 문자열에 적용하고 diff 로 돌려줘요. 자동으로 못 고치는 위반은 remaining 에 남아요. 파일은 쓰지 않아요.",
      "args": [
        {
          "name": "code",
          "type": "string",
          "required": true,
          "doc": "고칠 코드"
        },
        {
          "name": "filename",
          "type": "string",
          "required": false,
          "doc": "확장자로 언어를 정해요. 기본 snippet.tsx"
        }
      ]
    }
  ],
  "resources": [
    {
      "uri": "ds://llms.txt",
      "name": "llms.txt",
      "description": "AI 가 먼저 읽는 요약. 규칙 한 줄씩과 작업 순서예요.",
      "mimeType": "text/plain"
    },
    {
      "uri": "ds://DESIGN.md",
      "name": "DESIGN.md",
      "description": "토큰 값과 규칙 전문이에요.",
      "mimeType": "text/markdown"
    }
  ],
  "samples": [
    {
      "tool": "lint_code",
      "args": {
        "code": "export const A = () => <button style={{ color: \"#8a8a8a\", padding: \"7px\" }}>확인하기</button>;",
        "filename": "a.tsx"
      },
      "result": "{\n  \"file\": \"a.tsx\",\n  \"baseline\": \"기준: Fettle 내장 토큰\",\n  \"score\": 86,\n  \"summary\": {\n    \"violations\": 4,\n    \"errors\": 2,\n    \"warnings\": 2,\n    \"fixable\": 2,\n    \"byRule\": {\n      \"contrast/aa\": 1,\n      \"color/token-only\": 1,\n      \"space/scale\": 1,\n      \"copy/button-noun\": 1\n    }\n  },\n  \"violations\": [\n    {\n      \"line\": 1,\n      \"col\": 24,\n      \"rule\": \"contrast/aa\",\n      \"severity\": \"error\",\n  ... (37줄 더)"
    },
    {
      "tool": "suggest_fix",
      "args": {
        "code": "export const A = () => <button style={{ color: \"#8a8a8a\", padding: \"7px\" }}>확인하기</button>;",
        "filename": "a.tsx"
      },
      "result": "--- a/a.tsx\n+++ b/a.tsx\n@@ -1,1 +1,1 @@\n-export const A = () => <button style={{ color: \"#8a8a8a\", padding: \"7px\" }}>확인하기</button>;\n+export const A = () => <button style={{ color: \"#8a8a8a\", padding: \"8px\" }}>확인</button>;\n"
    },
    {
      "tool": "get_component",
      "args": {
        "name": "Button"
      },
      "result": "{\n  \"name\": \"Button\",\n  \"file\": \"src/ui/Button.tsx\",\n  \"description\": \"터치 높이 44px 이상. 색, 모서리, 높이는 모두 --button-* 토큰에서 온다.\",\n  \"props\": [\n    {\n      \"name\": \"variant\",\n      \"type\": \"\\\"primary\\\" | \\\"secondary\\\" | \\\"weak\\\" | \\\"danger\\\"\",\n      \"required\": false,\n      \"default\": \"\\\"primary\\\"\"\n    },\n    {\n      \"name\": \"size\",\n      \"type\": \"\\\"sm\\\" | \\\"md\\\" | \\\"lg\\\"\",\n      \"required\": false,\n      \"default\": \"\\\"md\\\"\"\n    },\n    {\n      \"name\": \"block\",\n      \"type\": \"boolean\",\n      \"required\": false\n    },\n    {\n      \"name\": \"icon\",\n      \"type\": \"ReactNode\",\n      \"required\": false\n  ... (47줄 더)"
    },
    {
      "tool": "get_tokens",
      "args": {
        "dials": {
          "preset": "blue",
          "theme": "dark"
        },
        "prefix": "--button-"
      },
      "result": "{\n  \"dials\": {\n    \"hue\": 263,\n    \"primary\": \"#1a5cf0\",\n    \"secondary\": null,\n    \"neutral\": \"cool\",\n    \"paper\": \"tint\",\n    \"pairing\": \"pretendard\",\n    \"radius\": 12,\n    \"scale\": 112,\n    \"density\": \"regular\",\n    \"motion\": \"calm\",\n    \"theme\": \"dark\",\n    \"finish\": \"flat\",\n    \"trend\": \"kr\"\n  },\n  \"count\": 10,\n  \"vars\": {\n    \"--button-bg\": \"var(--accent-default)\",\n    \"--button-fg\": \"var(--accent-on)\",\n    \"--button-radius\": \"var(--radius-2)\",\n    \"--button-edge\": \"none\",\n    \"--button-secondary-bg\": \"transparent\",\n    \"--button-height\": \"48px\",\n  ... (7줄 더)"
    }
  ],
  "comment": {
    "file": "src/demo/pr-demo-screen.tsx",
    "md": "<!-- design-check -->\n## 디자인 검사 실패\n\n**점수 48점** (기준 100점, -52) · 레포 전체 48점 (기준 100점)\n\n| 규칙 | 기준 | 이 PR | 변화 |\n|---|---:|---:|---:|\n| `color/token-only` 토큰 밖 색 금지 | 0 | 3 | +3 |\n| `type/scale` 글자 크기는 타입 단계만 | 0 | 1 | +1 |\n| `space/scale` 간격은 4의 배수 단계만 | 0 | 2 | +2 |\n| `touch/min-44` 누르는 요소는 44px 이상 | 0 | 1 | +1 |\n| `contrast/aa` 글자 대비 4.5:1 | 0 | 2 | +2 |\n| `number/tabular` 바뀌는 숫자는 고정폭 | 0 | 2 | +2 |\n| `copy/button-noun` 버튼 문구는 명사형 | 0 | 1 | +1 |\n| `copy/haeyo` 설명 문장은 해요체 | 0 | 1 | +1 |\n| `a11y/label` 아이콘 버튼과 입력창에는 이름 | 0 | 1 | +1 |\n\n바뀐 파일 1개 중 1개를 검사했어요. 규칙 12개 중 3개는 위반이 없어요.\n\n### 새로 생긴 위반 14건\n\n- `src/demo/pr-demo-screen.tsx:7` `color/token-only` 토큰에 없는 색 #f4f5f7 를 직접 썼어요 (자동 수정)\n  - var(--surface-sunken)(#f4f4f4)로 바꿔요. 눈으로는 거의 같아요.\n- `src/demo/pr-demo-screen.tsx:7` `space/scale` 간격 10px 는 4의 배수가 아니에요 (자동 수정)\n  - 12px 로 바꿔요\n- `src/demo/pr-demo-screen.tsx:7` `space/scale` 간격 7px 는 4의 배수가 아니에요 (자동 수정)\n  - 8px 로 바꿔요\n- `src/demo/pr-demo-screen.tsx:8` `contrast/aa` 글자 #1a5cf0 와 바탕 var(--surface-raised) 의 대비가 3.11:1 로 기준 4.5:1 에 못 미쳐요 (어두운 모드)\n  - 글자를 #427fff 쯤으로 바꿔요(4.63:1). 또는 글자를 var(--trend-down-text)로 바꿔요(5.15:1).\n- `src/demo/pr-demo-screen.tsx:8` `color/token-only` 토큰에 없는 색 #1a5cf0 를 직접 썼어요\n  - 가장 가까운 토큰은 var(--trend-down-text)(#006cd2)예요. 조금 달라 보여요. 확인 뒤 바꿔요.\n- `src/demo/pr-demo-screen.tsx:8` `type/scale` 글자 크기 13px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요 (자동 수정)\n  - 14px(var(--text-sm)) 로 바꿔요\n- `src/demo/pr-demo-screen.tsx:9` `contrast/aa` 글자 #b0b8c1 와 바탕 var(--surface-raised) 의 대비가 2.01:1 로 기준 4.5:1 에 못 미쳐요\n  - 글자를 #6e757d 쯤으로 바꿔요(4.66:1). 또는 글자를 var(--series-6-text)로 바꿔요(4.52:1).\n- `src/demo/pr-demo-screen.tsx:9` `number/tabular` 바뀌는 숫자를 보여 주는 <p> 가 고정폭 숫자(tabular-nums)가 아니에요 (자동 수정)\n  - `tabular` 클래스를 더해요\n- `src/demo/pr-demo-screen.tsx:9` `color/token-only` 토큰에 없는 색 #b0b8c1 를 직접 썼어요\n  - 가장 가까운 토큰은 var(--text-inverse)(#f4f4f4)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.\n- `src/demo/pr-demo-screen.tsx:9` `copy/haeyo` 설명 문장 「입니다」이 해요체가 아니에요\n  - ~해요, ~예요 로 끝내요\n- `src/demo/pr-demo-screen.tsx:11` `number/tabular` 바뀌는 숫자를 보여 주는 <span> 가 고정폭 숫자(tabular-nums)가 아니에요 (자동 수정)\n  - `tabular` 클래스를 더해요\n- `src/demo/pr-demo-screen.tsx:13` `touch/min-44` 버튼 높이가 32px 라 손가락으로 누르기 어려워요\n  - 44px 이상으로 키우거나, 보이는 크기는 두고 `hit-44` 로 누르는 영역만 44px 로 넓혀요. (`min-h-11`) 이 규칙이 안 맞는 화면이면 ds-lint.config.json 의 ruleScopes 에 {\"touch/min-44\": [\"src/mobile/**\"]} 처럼 적용할 폴더만 적어요.\n- `src/demo/pr-demo-screen.tsx:14` `copy/button-noun` 버튼 문구 「송금하기」가 「~하기」 꼴이에요 (자동 수정)\n  - 「송금」으로 바꿔요\n- `src/demo/pr-demo-screen.tsx:16` `a11y/label` 글자가 없는 버튼 <button> 에 이름(aria-label)이 없어요\n  - 버튼이 하는 일을 명사로 `aria-label` 에 적어요. 예: aria-label=\"링크 복사\"\n\n자동 수정이 되는 것이 7건이에요. `pnpm ds-lint --fix src/demo/pr-demo-screen.tsx` 로 고치고 남은 것은 위 안내대로 고쳐 주세요.\n\n### 시각 회귀\n\n화면 12장이 기준 이미지와 같아요.\n",
    "lint": {
      "files": [
        "src/demo/pr-demo-screen.tsx"
      ],
      "skipped": 0,
      "score": {
        "base": 100,
        "head": 48
      },
      "repoScore": {
        "base": 100,
        "head": 48
      },
      "rules": [
        {
          "id": "color/token-only",
          "title": "토큰 밖 색 금지",
          "base": 0,
          "head": 3,
          "delta": 3
        },
        {
          "id": "token/exists",
          "title": "없는 토큰 이름 금지",
          "base": 0,
          "head": 0,
          "delta": 0
        },
        {
          "id": "type/scale",
          "title": "글자 크기는 타입 단계만",
          "base": 0,
          "head": 1,
          "delta": 1
        },
        {
          "id": "space/scale",
          "title": "간격은 4의 배수 단계만",
          "base": 0,
          "head": 2,
          "delta": 2
        },
        {
          "id": "touch/min-44",
          "title": "누르는 요소는 44px 이상",
          "base": 0,
          "head": 1,
          "delta": 1
        },
        {
          "id": "contrast/aa",
          "title": "글자 대비 4.5:1",
          "base": 0,
          "head": 2,
          "delta": 2
        },
        {
          "id": "number/tabular",
          "title": "바뀌는 숫자는 고정폭",
          "base": 0,
          "head": 2,
          "delta": 2
        },
        {
          "id": "copy/button-noun",
          "title": "버튼 문구는 명사형",
          "base": 0,
          "head": 1,
          "delta": 1
        },
        {
          "id": "copy/haeyo",
          "title": "설명 문장은 해요체",
          "base": 0,
          "head": 1,
          "delta": 1
        },
        {
          "id": "copy/hapsyo",
          "title": "설명 문장은 합쇼체 (합쇼체 앱 전용)",
          "base": 0,
          "head": 0,
          "delta": 0
        },
        {
          "id": "copy/no-emdash",
          "title": "긴 줄표 금지",
          "base": 0,
          "head": 0,
          "delta": 0
        },
        {
          "id": "a11y/label",
          "title": "아이콘 버튼과 입력창에는 이름",
          "base": 0,
          "head": 1,
          "delta": 1
        }
      ],
      "added": [
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 7,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #f4f5f7 를 직접 썼어요",
          "how": "var(--surface-sunken)(#f4f4f4)로 바꿔요. 눈으로는 거의 같아요.",
          "fixable": true
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 7,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 10px 는 4의 배수가 아니에요",
          "how": "12px 로 바꿔요",
          "fixable": true
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 7,
          "rule": "space/scale",
          "severity": "warn",
          "message": "간격 7px 는 4의 배수가 아니에요",
          "how": "8px 로 바꿔요",
          "fixable": true
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 8,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #1a5cf0 와 바탕 var(--surface-raised) 의 대비가 3.11:1 로 기준 4.5:1 에 못 미쳐요 (어두운 모드)",
          "how": "글자를 #427fff 쯤으로 바꿔요(4.63:1). 또는 글자를 var(--trend-down-text)로 바꿔요(5.15:1).",
          "fixable": false
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 8,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #1a5cf0 를 직접 썼어요",
          "how": "가장 가까운 토큰은 var(--trend-down-text)(#006cd2)예요. 조금 달라 보여요. 확인 뒤 바꿔요.",
          "fixable": false
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 8,
          "rule": "type/scale",
          "severity": "error",
          "message": "글자 크기 13px 는 타입 단계(12, 14, 16, 18, 22, 24, 28, 30, 34, 36)에 없어요",
          "how": "14px(var(--text-sm)) 로 바꿔요",
          "fixable": true
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 9,
          "rule": "contrast/aa",
          "severity": "error",
          "message": "글자 #b0b8c1 와 바탕 var(--surface-raised) 의 대비가 2.01:1 로 기준 4.5:1 에 못 미쳐요",
          "how": "글자를 #6e757d 쯤으로 바꿔요(4.66:1). 또는 글자를 var(--series-6-text)로 바꿔요(4.52:1).",
          "fixable": false
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 9,
          "rule": "number/tabular",
          "severity": "warn",
          "message": "바뀌는 숫자를 보여 주는 <p> 가 고정폭 숫자(tabular-nums)가 아니에요",
          "how": "`tabular` 클래스를 더해요",
          "fixable": true
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 9,
          "rule": "color/token-only",
          "severity": "error",
          "message": "토큰에 없는 색 #b0b8c1 를 직접 썼어요",
          "how": "가장 가까운 토큰은 var(--text-inverse)(#f4f4f4)예요. 달라 보여서 자동으로 바꾸지 않아요. 토큰에 없는 색이면 토큰부터 만들고, 있으면 쓰임에 맞는 토큰을 골라요.",
          "fixable": false
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 9,
          "rule": "copy/haeyo",
          "severity": "warn",
          "message": "설명 문장 「입니다」이 해요체가 아니에요",
          "how": "~해요, ~예요 로 끝내요",
          "fixable": false
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 11,
          "rule": "number/tabular",
          "severity": "warn",
          "message": "바뀌는 숫자를 보여 주는 <span> 가 고정폭 숫자(tabular-nums)가 아니에요",
          "how": "`tabular` 클래스를 더해요",
          "fixable": true
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 13,
          "rule": "touch/min-44",
          "severity": "error",
          "message": "버튼 높이가 32px 라 손가락으로 누르기 어려워요",
          "how": "44px 이상으로 키우거나, 보이는 크기는 두고 `hit-44` 로 누르는 영역만 44px 로 넓혀요. (`min-h-11`) 이 규칙이 안 맞는 화면이면 ds-lint.config.json 의 ruleScopes 에 {\"touch/min-44\": [\"src/mobile/**\"]} 처럼 적용할 폴더만 적어요.",
          "fixable": false
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 14,
          "rule": "copy/button-noun",
          "severity": "warn",
          "message": "버튼 문구 「송금하기」가 「~하기」 꼴이에요",
          "how": "「송금」으로 바꿔요",
          "fixable": true
        },
        {
          "file": "src/demo/pr-demo-screen.tsx",
          "line": 16,
          "rule": "a11y/label",
          "severity": "error",
          "message": "글자가 없는 버튼 <button> 에 이름(aria-label)이 없어요",
          "how": "버튼이 하는 일을 명사로 `aria-label` 에 적어요. 예: aria-label=\"링크 복사\"",
          "fixable": false
        }
      ],
      "resolved": 0,
      "failed": true
    },
    "visualShots": 12
  },
  "trend": [
    {
      "label": "2ea893c",
      "date": "2026-12-08",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "aa6bfde",
      "date": "2026-12-08",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "8fe3f61",
      "date": "2026-12-08",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "8dfb178",
      "date": "2026-12-08",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "0bb675e",
      "date": "2026-12-11",
      "stage": "MCP 서버",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "e575c62",
      "date": "2026-12-11",
      "stage": "MCP 서버",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "660d703",
      "date": "2026-12-11",
      "stage": "MCP 서버",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "2fee851",
      "date": "2026-12-15",
      "stage": "토큰 엔진",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "984a464",
      "date": "2026-12-15",
      "stage": "토큰 엔진",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "56d6fca",
      "date": "2026-12-15",
      "stage": "검사기",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "5e8bd52",
      "date": "2026-12-15",
      "stage": "토큰 엔진",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "cf45b2d",
      "date": "2026-12-15",
      "stage": "토큰 엔진",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "f2fed8a",
      "date": "2026-12-15",
      "stage": "PR 검사",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "6ca98c9",
      "date": "2026-12-15",
      "stage": "훅 연결",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "01e2cb6",
      "date": "2026-12-15",
      "stage": "훅 연결",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "60c2f22",
      "date": "2026-12-15",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "92e4410",
      "date": "2026-12-15",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "fd6ebc6",
      "date": "2026-12-15",
      "stage": "훅 연결",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "bbe8aa7",
      "date": "2026-12-15",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "94d4076",
      "date": "2026-12-15",
      "stage": "정리",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    },
    {
      "label": "지금",
      "date": "",
      "stage": "현재",
      "files": 226,
      "score": 100,
      "errors": 0,
      "warnings": 0
    }
  ]
} as const;
