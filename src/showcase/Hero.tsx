// 위젯 탭 첫 화면과 나머지 탭의 머리. 숫자는 카드 대신 가는 선으로 나눈 장부로 보여요. 연락처는 바닥줄에 있어요.

export type Stat = { label: string; n: number; unit: string };

/** 숫자 장부. flat 이면 제목 옆에 한 줄로 눕혀요 */
export function Ledger({ stats, flat }: { stats: Stat[]; flat?: boolean }) {
  return (
    <dl className="sc-ledger" data-flat={flat ? "" : undefined} aria-label="요약">
      {stats.map((s) => (
        <div key={s.label}>
          <dt>{s.label}</dt>
          <dd className="tabular">
            {s.n}
            <small>{s.unit}</small>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** 위젯 탭 첫머리. Fettle 가 무엇을 하는지 한 장으로 말하고, 바로 아래 프리셋 탭으로 이어져요 */
export function Hero({ stats, total }: { stats: Stat[]; total: number }) {
  return (
    <header className="sc-hero pt-2">
      <div className="sc-hero-grid">
        <div className="flex min-w-0 flex-col gap-4">
          <p className="sc-eyebrow">Fettle</p>
          <h1>디자인 규칙은 시스템이 지키고, AI는 그 규칙 안에서 화면을 만들어요</h1>
          <p className="m-0 max-w-[560px] tabular text-[14px] leading-relaxed text-secondary [word-break:keep-all]">
            규칙을 어긴 화면은 저장하는 순간 되돌아와요. 아래에서 프리셋을 바꾸면 위젯 {total}개가 한꺼번에 달라지고, 위젯을 누르면 코드와 토큰, 지키는 규칙이 보여요.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href="/fettle-starter.zip" download className="h-btn" data-variant="primary" data-size="md">
              Fettle 스타터 받기
            </a>
            <a href="?tab=docs" className="h-btn" data-variant="secondary" data-size="md">
              설치 안내
            </a>
          </div>
        </div>
        <Ledger stats={stats} />
      </div>
    </header>
  );
}

/** 탭 머리. 모든 탭이 같은 리듬을 써요: 왼쪽에 이름과 한두 줄 설명, 오른쪽에 눕힌 장부(있을 때만) */
export function TabHead({ title, lead, stats }: { title: string; lead: string; stats?: Stat[] }) {
  return (
    <header className="sc-head">
      <div className="min-w-0">
        <h1>{title}</h1>
        <p>{lead}</p>
      </div>
      {stats ? <Ledger stats={stats} flat /> : null}
    </header>
  );
}
