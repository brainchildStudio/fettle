# M4 실제 앱 적용 수치

이미 출시한 두 앱에 Fettle 검사기(ds-lint)를 앱 설정만 바꿔 돌린 결과예요. 숫자는 모두 `docs/m4/*.json` 의 측정값이고, 어림하지 않았어요.

| 앱 | 처음 | 끝 | 자동 수정 | 직접 고침 | 예외 | 고친 시간 |
|---|---:|---:|---:|---:|---:|---|
| 또쿠오카 (`fukuoka-now`) | 412 | 0 | 308 | 25 | 79 | 3분 26초 |
| 아카샤 (`akasha`) | 1,752 | 0 | 1,626 | 3 | 123 | 1분 4초 |

- 자동 + 직접 + 예외 = 처음 위반 수예요. 규칙별로 맞는지 `scripts/m4-snapshot.ts` 가 만들 때마다 확인해요.
- 시간은 앱 브랜치를 만든 뒤 고치기 시작한 때부터 위반이 0 이 된 때까지예요(`ledger.json`). 설정 기능과 팔레트 추출 스크립트를 만든 시간은 넣지 않았어요.
- 앱 브랜치 `harness/ds-lint` 에 커밋만 했고 푸시하지 않았어요. main, master 는 건드리지 않았어요.

## 숫자를 읽을 때 알아 둘 것

- 설정은 앱 쪽에 맞췄어요. 글자 크기는 앱이 쓰던 정수 단계, 간격은 2px 단위(1px 헤어라인은 허용), 아카샤 문구는 합쇼체예요. 기본 설정으로 재면 수치가 달라져요(`docs/m4/configs/`).
- 아카샤는 토큰 체계가 거의 없어서 쓰던 색 304개를 모아 팔레트 토큰 170개와 알파용 채널 토큰 60개로 만들었어요(`scripts/m4-akasha-palette.ts`). 이름은 색값 그대로라(`--c-ddc394`) 위반 0 은 「토큰 목록으로 옮겼다」는 뜻이고, 디자인을 다시 한 것이 아니에요. 눈에 안 띄는 차이(OKLab 0.01 이내)는 한 토큰으로 묶여서 화면 색이 아주 조금 움직였어요.
- 간격과 글자 단계 맞춤으로 화면이 몇 px 움직였어요. 전후 화면은 `shots/<앱>/` 에 있고, `*-diff.png` 의 빨간 곳이 바뀐 픽셀이에요.
- 예외는 이유를 주석(`ds-decor`, `ds-allow`, `ds-allow-file`)으로 적은 것이에요. 그림 색, 캔버스와 지도 라이브러리처럼 `var()` 를 못 읽는 곳, 개발자용 오류 문구가 대부분이에요. 앱별 내역은 `ledger.json` 에 있어요.
- 검사 밖: 또쿠오카 `src/design`, `src/ui`(디자인 캔버스용 별도 코드), 아카샤 `src/vendor`, `src/locales/en.js`, 테스트 파일, `site/`.
- 일반 JS 의 색 문자열은 캔버스일 수 있어서 자동으로 고치지 않아요. 직접 보고 예외로 적었어요.

## 확인

- 또쿠오카: `pnpm build` 통과. 테스트 모음은 없고 `oxlint` 는 원래 있던 경고만 나와요. 화면 4곳(홈, 야타이, 맛집, 면세) 전후 캡처.
- 아카샤: `npm run build`, `npm run check` 통과, `npm test` 704건 통과(바꾸기 전과 같은 704건). 웹 배포는 하지 않았어요. 화면 4곳(홈, 오늘, 타로, 설정) 전후 캡처.
- 캡처는 헤드리스 크롬(소리 끔, 시계 고정, 바깥 네트워크 차단, 애니메이션 끔)으로 `scripts/m4-shots.mjs` 가 찍어요.

## 다시 재는 법

```bash
node scripts/m4-measure.ts <앱> <before|after> --root 앱폴더   # docs/m4/<앱>-<단계>.json, .md
node scripts/m4-shots.mjs shoot <앱> <before|after> <주소>      # docs/m4/shots/<앱>/
node scripts/m4-shots.mjs diff <앱>
node scripts/m4-snapshot.ts                                    # Fettle 탭 「실제 앱 적용」 데이터
node tools/ds-lint/cli.ts --root <앱폴더> --config docs/m4/configs/<앱>.json --suppressed
```
