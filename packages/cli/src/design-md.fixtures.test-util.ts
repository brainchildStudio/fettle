// import 시험용 견본. 전부 지어낸 브랜드이고 실제 회사의 DESIGN.md 는 넣지 않아요.
const EM = String.fromCharCode(0x2014);

const FOOTER = `
---
Source: https://oh-my-design.kr/design-systems/pebble · Raw twin of references/pebble/DESIGN.md
Install 621 quality-graded references for your AI coding agent: npx oh-my-design-cli@latest
`;

/** 값이 다 있는 견본: 참조 색, 알파 색, 긴 글자 단계, 반경, 글꼴(재배포 권리 불명 + 대체 글꼴) */
export const PEBBLE = `---
name: Pebble
colors:
  primary: '#4a8af4'
  primary-hover: '#2559c4'
  on-primary: '#ffffff'
  canvas: '#ffffff'
  foreground: '#1b1f27'
  muted: '#8a8f98'
  surface: '#f3f4f6'
  border: '#e3e5e9'
  brandAlt: '{colors.primary}'
  base_gray_900: '#111318'
  shade: 'rgba(0,0,0,0.4)'
  Base.Gray-900: '#121418'
typography:
  headline:
    fontSize: 22px
    fontWeight: 700
  title:
    fontSize: 18px
    fontWeight: 600
  body:
    fontSize: 16px
    fontWeight: 400
  body-small:
    fontSize: 14px
    fontWeight: 400
  caption:
    fontSize: 12px
    fontWeight: 400
rounded:
  sm: 4px
  md: 0.5rem
  full: 9999px
spacing:
  xs: 4
  sm: 8
  md: 12
  lg: 16
  xl: 24
components:
  button:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.on-primary}'
omitted:
  - section: components
    reason: Not measured ${EM} pending review.
fonts:
  roles:
    sans: Pebble Sans
    mono: System
  faces:
    Pebble Sans:
      scripts:
        - latin
      distribution: none-asserted
      substitutes:
        latin:
          family: IBM Plex Sans
          provider: google
          label: substitute ${EM} not the brand face
  safeDefaults:
    hangul:
      - Noto Sans KR
---

# Design System Inspiration of Pebble

## Governance

### Known Gaps

- **Contrast.** Text on primary is measured, not adjusted.
${FOOTER}`;

/** 간격이 비어 있다고 적은 견본: 글자 크기 2개, 글꼴 정보 없음 */
export const QUILL = `---
name: Quill
colors:
  primary: '#7a3ff2'
  on-primary: '#ffffff'
  canvas: '#fcfcfd'
  foreground: '#202124'
typography:
  title:
    fontSize: 24px
  body:
    fontSize: 16px
omitted:
  - section: spacing
    reason: No verified values in current evidence.
---

# Design System Inspiration of Quill
`;

/** 간격 최대공약수가 1 인 견본 */
export const DUNE = `---
name: Dune
colors:
  primary: '#0b7a4b'
  canvas: '#ffffff'
  foreground: '#10241a'
typography:
  a:
    fontSize: 12px
  b:
    fontSize: 14px
  c:
    fontSize: 20px
spacing:
  a: 5
  b: 8
  c: 13
---
`;

/** 재배포 가능한 글꼴 */
export const FERN = `---
name: Fern
colors:
  primary: '#1d6b3a'
  canvas: '#ffffff'
  foreground: '#102016'
spacing:
  a: 8
  b: 16
fonts:
  roles:
    sans: Open Fern
  faces:
    Open Fern:
      distribution: public
---
`;

export const NO_FRONT_MATTER = "# Design System\n\n<!-- design-md:section overview -->\n색은 파랑이에요.\n";
export const ONE_COLOR = "---\nname: Solo\ncolors:\n  primary: '#111111'\n---\n";

/** 견본을 돌려주는 가짜 fetch. llms.txt 는 id 목록 */
export function fakeFetch(files: Record<string, string>, opts: { llms?: boolean; html?: boolean } = {}): typeof fetch {
  const ids = Object.keys(files);
  return (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/llms.txt")) {
      if (opts.llms === false) return new Response("nope", { status: 500 });
      return new Response(ids.map((i) => `- ${i}: https://oh-my-design.kr/${i}/design.md`).join("\n"), { status: 200, headers: { "content-type": "text/plain" } });
    }
    const m = url.match(/oh-my-design\.kr\/([a-z0-9-]+)\/design\.md$/);
    if (opts.html) return new Response("<html>오류</html>", { status: 200, headers: { "content-type": "text/html" } });
    if (m && files[m[1]] !== undefined) return new Response(files[m[1]], { status: 200, headers: { "content-type": "text/markdown" } });
    return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
  }) as typeof fetch;
}
