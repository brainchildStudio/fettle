# Fettle landing page

A static page for https://fettle.brainchild.studio. The app lives at https://app.fettle.brainchild.studio.

- `index.html` is a single hand-written page with no build step. The layout is a grid of plaster-relief tiles on a black header.
- Tiles are Blender plaster-relief renders in `img/clay/` (WebP, 1x and 2x, plus `trim.mp4` / `trim.webm` for the scroll-scrubbed video). Language (KO/EN) is switched in the page and kept in `localStorage` (`fettle-lang`).
- The font (`PretendardVariable.woff2`) is under the SIL OFL 1.1.
- Deploy: publish this folder as-is. Use a Vercel project whose root directory is `landing/`, then attach `fettle.brainchild.studio`.

---

# Fettle 소개 페이지

https://fettle.brainchild.studio 에 올리는 정적 페이지입니다. 앱은 https://app.fettle.brainchild.studio 에 있습니다.

- `index.html` 은 빌드 없이 쓰는 한 장짜리 페이지입니다. 검은 머리줄 아래 석고 부조 타일 격자로 짰습니다.
- 타일은 Blender 로 렌더한 석고 부조 그림이고 `img/clay/` 에 WebP(1x, 2x)로 있습니다. 스크롤로 재생되는 영상은 `trim.mp4`, `trim.webm` 입니다. 한·영 전환은 페이지 안에서 하고 `localStorage`(`fettle-lang`)에 저장합니다.
- 글꼴(`PretendardVariable.woff2`)은 SIL OFL 1.1 입니다.
- 배포: 이 폴더를 그대로 올립니다. 루트 디렉터리를 `landing/` 으로 둔 Vercel 프로젝트를 만들고 `fettle.brainchild.studio` 를 붙입니다.
