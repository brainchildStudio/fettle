// 상단 바: 로고, 탭 알약, 동그란 아이콘 버튼. 좁은 폭에서는 탭이 두 번째 줄로 내려가요
import { cn } from "@/ui/cn";
import { copy } from "@/copy";
import { activePreset } from "@/tokens/engine";
import { colorName } from "@/tokens/colorName";
import { setDialOpen, useDialView } from "./dialView";
import { useTokens } from "@/tokens/useTokens";
import { ArrowRedo20Regular, ArrowUndo20Regular, Link20Regular, TextEditStyle20Regular, WeatherMoon20Regular, WeatherSunny20Regular } from "@fluentui/react-icons";

export type Tab = "widgets" | "components" | "tokens" | "harness" | "icons" | "docs";
export const TABS: Tab[] = ["widgets", "components", "tokens", "icons", "harness", "docs"];
// Fettle 심볼(석고 항아리, 가로 세 겹과 덜어낸 초록 조각). 몸통은 currentColor 라 밝게·어둡게 셸 글자색을 따라요
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} aria-hidden className="shrink-0 select-none">
      <path fill="currentColor" d="M168,18c0,12 -12,18 -12,38c0,23.24 24.17,31.48 41.3,50h-138.61c17.13,-18.52 41.3,-26.76 41.3,-50c0,-20 -12,-26 -12,-38z" />
      <path fill="currentColor" d="M43.94,172c-1.24,-6.76 -1.94,-14.08 -1.94,-22c0,-11.3 2.2,-20.41 5.75,-28h78.25l50,50z" />
      <path fill="currentColor" d="M207.9,188c-8.43,24.72 -23.55,40.26 -31.9,50h-96c-8.35,-9.74 -23.47,-25.28 -31.9,-50z" />
      <path fill="#14b866" d="M240.78,131.9c3.55,7.59 5.75,16.7 5.75,28c0,7.92 -0.71,15.24 -1.94,22h-36.06l-50,-50z" />
    </svg>
  );
}

const ROUND = "relative inline-flex size-10 hit-44 shrink-0 cursor-pointer items-center justify-center rounded-[var(--sc-r-ctl)] border border-[var(--line-shell-strong)] bg-[var(--surface-shell-raised)] text-[var(--text-on-shell-icon)] transition-colors hover:text-[var(--text-on-shell)] disabled:cursor-default disabled:opacity-40 aria-pressed:border-[var(--shell-point)] aria-pressed:text-[var(--text-on-shell)]";

const navItem = (on: boolean) =>
  cn("inline-flex h-10 hit-44 shrink-0 cursor-pointer items-center rounded-[var(--sc-r-ctl)] border-0 text-[14px] whitespace-nowrap transition-colors", on ? "bg-[var(--surface-shell-active)] px-4 font-medium text-[var(--text-on-shell-active)]" : "bg-transparent px-3 text-[var(--text-on-shell-muted)] hover:text-[var(--text-on-shell)]");

/** 토큰 칩: 버튼 색과 포인트 색 두 점, 프리셋 이름. 누르면 다이얼 열고 닫기. 휴대폰 폭에서는 점만 */
function DialChip() {
  const { dials, tokens } = useTokens();
  const { open } = useDialView();
  const button = dials.primary ?? tokens.semantic.accent.default;
  const point = dials.secondary ?? (dials.primary ? null : button);
  const name = activePreset(dials)?.name ?? "직접 조정";
  const said = `${colorName(button)}${point && point !== button ? `, 포인트 ${colorName(point)}` : ""}`;
  return (
    <button
      type="button"
      aria-label={`다이얼, ${name}, ${said}`}
      aria-pressed={open}
      aria-controls="dial-panel"
      onClick={() => setDialOpen(!open)}
      className="relative inline-flex h-10 hit-44 shrink-0 cursor-pointer items-center gap-2 rounded-[var(--sc-r-ctl)] border border-[var(--line-shell-strong)] bg-[var(--surface-shell-raised)] px-3 text-[var(--text-on-shell-icon)] transition-colors hover:text-[var(--text-on-shell)] aria-pressed:border-[var(--shell-point)] aria-pressed:text-[var(--text-on-shell)] max-md:size-10 max-md:justify-center max-md:px-0"
    >
      <span className="flex items-center" aria-hidden>
        <span className="size-4 rounded-full ring-1 ring-white/35" style={{ background: button }} />
        {point && point !== button ? <span className="-ml-1 size-4 rounded-full ring-2 ring-[var(--surface-shell-raised)]" style={{ background: point }} /> : null}
      </span>
      <span className="hidden text-[14px] font-medium md:inline">{name}</span>
    </button>
  );
}

function MainNav({ tab, onTab, className }: { tab: Tab; onTab: (t: Tab) => void; className?: string }) {
  return (
    <nav aria-label="화면" className={cn("flex items-center gap-1", className)}>
      {TABS.map((id) => (
        <button key={id} type="button" aria-current={id === tab ? "page" : undefined} onClick={() => id !== tab && onTab(id)} className={navItem(id === tab)}>
          {copy.tabs[id]}
        </button>
      ))}
    </nav>
  );
}

/** 상단 바. 왼쪽 로고와 이름, 가운데 탭(xl 이상), 오른쪽 동그란 아이콘 버튼. xl 미만은 탭이 두 번째 줄에서 가로로 밀려요 */
export function Header({ tab, onTab, polishOpen, onPolish }: { tab: Tab; onTab: (t: Tab) => void; polishOpen: boolean; onPolish: () => void }) {
  const { dials, set, history, undo, redo, copyLink } = useTokens();
  const dark = dials.theme === "dark";
  return (
    <>
      <header className="relative z-10 grid h-14 shrink-0 grid-cols-[1fr_auto] items-center gap-3 px-4 md:h-[72px] md:px-5 xl:grid-cols-[1fr_auto_1fr]">
        <div className="flex min-w-0 items-center gap-3 justify-self-start text-[16px] font-semibold text-[var(--text-on-shell)]">
          <Logo size={36} />
          <span className="truncate tracking-[-0.01em]">{copy.product}</span>
        </div>

        <MainNav tab={tab} onTab={onTab} className="hidden xl:flex" />

        <div className="flex items-center gap-3 justify-self-end">
          <button type="button" aria-label="문구 다듬기" aria-pressed={polishOpen} aria-controls="polish-panel" onClick={onPolish} className="relative inline-flex h-10 hit-44 shrink-0 cursor-pointer items-center gap-2 rounded-[var(--sc-r-ctl)] border border-[var(--line-shell-strong)] bg-[var(--surface-shell-raised)] px-3 text-[14px] font-medium text-[var(--text-on-shell-icon)] transition-colors hover:text-[var(--text-on-shell)] aria-pressed:border-[var(--shell-point)] aria-pressed:text-[var(--text-on-shell)] max-md:size-10 max-md:justify-center max-md:px-0">
            <TextEditStyle20Regular />
            <span className="hidden md:inline">문구</span>
          </button>
          <DialChip />
          <button type="button" className={`${ROUND} max-sm:hidden`} aria-label="되돌리기" title="되돌리기 (Cmd+Z)" onClick={undo} disabled={history.back === 0}>
            <ArrowUndo20Regular />
          </button>
          <button type="button" className={`${ROUND} max-sm:hidden`} aria-label="다시 하기" title="다시 하기 (Cmd+Shift+Z)" onClick={redo} disabled={history.fwd === 0}>
            <ArrowRedo20Regular />
          </button>
          <button type="button" className={`${ROUND} max-sm:hidden`} aria-label="링크 복사" title="링크 복사" onClick={copyLink}>
            <Link20Regular />
          </button>
          <button type="button" className={ROUND} aria-label={dark ? "라이트로 바꾸기" : "다크로 바꾸기"} title={dark ? "라이트" : "다크"} onClick={() => set({ theme: dark ? "light" : "dark" })}>
            {dark ? <WeatherMoon20Regular /> : <WeatherSunny20Regular />}
          </button>
        </div>
      </header>

      <MainNav tab={tab} onTab={onTab} className="shrink-0 overflow-x-auto px-4 py-2 xl:hidden" />
    </>
  );
}
