# Fettle landing page

A static page for https://fettle.brainchild.studio. The app lives at https://app.fettle.brainchild.studio.

- `index.html` is a single hand-written page with no build step. A hero (one line, install command, trimming clip) sits above a grid of plaster-relief tiles in mixed sizes.
- Tiles are Blender plaster-relief renders in `img/e/` (WebP, 1x and 2x). The hero plays a short trimming clip once (`trim.mp4`, `trim.webm`), with `poster.webp` and `end.webp` as stills; a Replay button plays it again. Right below the hero, a demo section (`#demo`) replays once as it scrolls into view: a save, the hook's real output, the fix, and a before/after card (it is fully visible with no JS or reduced motion). Language (KO/EN) is switched in the page and kept in `localStorage` (`fettle-lang`).
- The font (`PretendardVariable.woff2`) is under the SIL OFL 1.1.
- Deploy: publish this folder as-is. Use a Vercel project whose root directory is `landing/`, then attach `fettle.brainchild.studio`.

---

# Fettle 소개 페이지

https://fettle.brainchild.studio 에 올리는 정적 페이지입니다. 앱은 https://app.fettle.brainchild.studio 에 있습니다.

- `index.html` 은 빌드 없이 쓰는 한 장짜리 페이지입니다. 첫 화면(한 줄 소개, 설치 명령, 깎기 영상) 아래로 크기가 섞인 석고 부조 타일 격자가 이어집니다.
- 타일은 Blender 로 렌더한 석고 부조 그림이고 `img/e/` 에 WebP(1x, 2x)로 있습니다. 첫 화면 영상은 한 번 재생되는 짧은 깎기 장면(`trim.mp4`, `trim.webm`)이고, 정지 그림은 `poster.webp`·`end.webp` 입니다. 「다시 보기」로 다시 재생합니다. 히어로 바로 아래 데모 구간(`#demo`)은 화면에 들어오면 한 번 재생되고(저장, 훅의 실제 출력, 고침, 전후 카드), JS 가 꺼져 있거나 모션 줄임이면 처음부터 전부 보입니다. 한·영 전환은 페이지 안에서 하고 `localStorage`(`fettle-lang`)에 저장합니다.
- 글꼴(`PretendardVariable.woff2`)은 SIL OFL 1.1 입니다.
- 배포: 이 폴더를 그대로 올립니다. 루트 디렉터리를 `landing/` 으로 둔 Vercel 프로젝트를 만들고 `fettle.brainchild.studio` 를 붙입니다.
