// 바닥줄. 스튜디오와 킬른, 핀치 바닥줄과 같은 결: 이름과 한 줄, 만든 곳과 연락, 맨 아래 저작권과 소셜
import { copy } from "@/copy";
import { Logo } from "./Header";

const MAIL = "hello@brainchild.works";
const STUDIO = "https://brainchild-studio.vercel.app";
const TEAM = "https://brainchild.works";
const IG = "https://www.instagram.com/brainchild.works.official/";
const TH = "https://www.threads.com/@brainchild.works.official";

const LINK = "inline-flex min-h-11 items-center text-[14px] text-[var(--text-muted)] underline-offset-4 transition-colors hover:text-[var(--text-default)] hover:underline md:min-h-8";
const SOCIAL = "grid size-11 place-items-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-default)]";

export function ShellFooter() {
  return (
    <footer className="mt-20 border-t border-[var(--line-default)] pt-10 pb-4">
      <div className="grid gap-8 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 text-[16px] font-semibold text-[var(--text-default)]">
            <Logo size={28} />
            {copy.product}
          </div>
          <p className="m-0 max-w-[320px] text-[14px] leading-relaxed text-[var(--text-muted)]">{copy.tagline}</p>
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="sc-eyebrow mb-2">Made by</h2>
          <span className="inline-flex min-h-8 items-center text-[14px] text-[var(--text-default)]">BrainChild</span>
          <a href={STUDIO} className={LINK}>
            BrainChild Studio ↗
          </a>
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="sc-eyebrow mb-2">Contact</h2>
          <a href={`mailto:${MAIL}`} className={LINK}>
            {MAIL}
          </a>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[var(--line-default)] pt-4 text-[12px] text-[var(--text-subtle)]">
        <span>
          © 2026 BrainChild ·{" "}
          <a href={TEAM} target="_blank" rel="noopener noreferrer" className="text-[var(--text-muted)] underline-offset-4 hover:text-[var(--text-default)] hover:underline">
            Brainchild Works ↗
          </a>
        </span>
        <span className="-mr-2 flex items-center">
          <a href={IG} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={SOCIAL}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </a>
          <a href={TH} target="_blank" rel="noopener noreferrer" aria-label="Threads" className={SOCIAL}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M16.5 11.2c-.4-2.6-2.1-3.9-4.4-3.9-2.6 0-4.3 1.9-4.3 4.7 0 3 1.9 4.9 4.6 4.9 2.4 0 4-1.4 4-3.4 0-1.9-1.6-3-3.7-3-1.9 0-3 .9-3 2.1 0 1.1.9 1.8 2.1 1.8 1.7 0 2.8-1.5 2.7-4.4" />
              <path d="M19.5 8.5C18.3 5 15.6 3 12 3 6.8 3 3.5 6.8 3.5 12S6.8 21 12 21c3.6 0 6.3-1.8 7.4-5" />
            </svg>
          </a>
        </span>
      </div>
    </footer>
  );
}
