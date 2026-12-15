import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { componentCategories, componentGroups, components, domains, widgetCategories, widgets, type Entry } from "@/catalog";
import { HARNESS } from "@/harness/data.generated";
import { Fettle, HARNESS_SECTIONS } from "@/harness/Harness";
import { ICON_SECTIONS, Icons } from "@/icons/Icons";
import { activePreset } from "@/tokens/engine";
import { useTokens } from "@/tokens/useTokens";
import { cn } from "@/ui/cn";
import { CAT_W, CategoryNav, catKey, useCatFold, type NavDomain } from "@/showcase/CategoryNav";
import { Chips, type SideItem } from "@/showcase/Chips";
import { DialPanel } from "@/showcase/DialPanel";
import { Docs } from "@/showcase/Docs";
import { ExportDialog } from "@/showcase/ExportDialog";
import { Board, IndexStrip, ShelfHead } from "@/showcase/Gallery";
import { Header, TABS, type Tab } from "@/showcase/Header";
import { Hero, TabHead, type Stat } from "@/showcase/Hero";
import { ShellFooter } from "@/showcase/ShellFooter";
import { StageTabs } from "@/showcase/StageTabs";
import { useFrameVars } from "@/showcase/frame";
import { PolishPanel } from "@/showcase/PolishPanel";
import { TOKEN_SECTIONS, TokenBoards } from "@/showcase/TokenBoards";
import { Toasts } from "@/showcase/Toasts";
import { WidgetPanel } from "@/showcase/WidgetPanel";
import { useDialAt } from "@/showcase/dialView";

const FADE_IN = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as const } };

const INTRO: Record<Tab, [string, string]> = {
  widgets: ["위젯", "분야마다 위젯이 모두 같은 토큰에서 색, 모서리, 숫자 크기를 받아요. 다이얼을 돌리면 이 화면이 바로 달라져요."],
  components: ["공통 컴포넌트", "버튼부터 스위치, 슬라이더, 시트, 표, 차트까지 묶음별로 모았어요. 색과 크기를 직접 정하지 않고 토큰만 읽어요."],
  harness: ["Fettle", "디자인 규칙을 사람이 아니라 시스템이 지키게 해요."],
  icons: ["아이콘", "토큰이 지키는 클레이 3D 아이콘이에요. 지금 보이는 그림은 GPT 가 그린 기준 그림이고, Blender 도형 조합으로 옮기는 3D 재현은 실험 중이에요."],
  docs: ["문서", "설치부터 위젯 만들기, 다이얼과 토큰, 규칙과 검사까지 Fettle 를 쓰는 방법을 모았어요."],
  tokens: ["토큰", "원시, 시맨틱, 컴포넌트 세 층으로 쌓은 토큰을 한눈에 봐요. 글자 색은 대비를 자동으로 맞춰요."],
};

type View = { tab: Tab; cat: string };

/** 주소의 tab 과 cat. 위젯 보기 값은 all, 분야, 분야/분류 중 하나예요 */
function viewFromUrl(): View {
  const q = new URLSearchParams(window.location.search);
  const tab = TABS.find((t) => t === q.get("tab")) ?? "widgets";
  let cat = q.get("cat") ?? "all";
  const shelf = tab === "widgets" ? { groups: domains, cats: widgetCategories } : tab === "components" ? { groups: componentGroups, cats: componentCategories } : null;
  if (shelf && cat !== "all" && !shelf.groups.some((d) => d.slug === cat || shelf.cats.some((c) => catKey(c.domain ?? "", c.slug) === cat))) {
    // 묶음 없이 분류만 적힌 옛 링크
    const old = shelf.cats.find((c) => c.slug === cat);
    cat = old ? catKey(old.domain ?? "", old.slug) : "all";
  }
  return { tab, cat };
}

const countIn = (list: Entry[], category: string, domain?: string) => list.filter((e) => e.category === category && (!domain || e.domain === domain)).length;

/** 첫머리 장부에 적는 숫자 넷 */
const statsOf = (label: string, total: number, groups: [string, number], fixes: number): Stat[] => [
  { label, n: total, unit: "개" },
  { label: groups[0], n: groups[1], unit: "개" },
  { label: "Fettle 규칙", n: HARNESS.rules.length, unit: "개" },
  { label: "대비 자동 보정", n: fixes, unit: "건" },
];

/** 스크롤 중인 영역에만 스크롤바가 보이게 표시를 달았다 떼요 */
function useScrollingMark() {
  useEffect(() => {
    const pending = new Map<Element, number>();
    const mark = (ev: Event) => {
      const el = ev.target === document ? document.documentElement : ev.target;
      if (!(el instanceof Element)) return;
      el.setAttribute("data-scrolling", "");
      window.clearTimeout(pending.get(el));
      pending.set(el, window.setTimeout(() => el.removeAttribute("data-scrolling"), 900));
    };
    window.addEventListener("scroll", mark, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", mark, { capture: true });
  }, []);
}

export function App() {
  const [view, setView] = useState(viewFromUrl);
  const { tab, cat } = view;
  const [opened, setOpened] = useState<Entry | null>(null);
  const [polish, setPolish] = useState(false);
  const [exporting, setExporting] = useState(false);
  const at = useDialAt(opened !== null || polish);
  const sheet = useRef<HTMLDivElement>(null);
  const { tokens, dials } = useTokens();
  const frame = useFrameVars();
  const folded = useCatFold();
  useScrollingMark();

  // 탭과 보기 값을 주소에 담아 링크로 그대로 열려요. 다이얼 키는 건드리지 않아요
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (tab === "widgets") q.delete("tab");
    else q.set("tab", tab);
    if (cat === "all") q.delete("cat");
    else q.set("cat", cat);
    const qs = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  }, [tab, cat]);

  // 왼쪽 메뉴의 첫 단계. 위젯 탭은 분야, 컴포넌트 탭은 묶음이에요
  const shelfOf = useCallback(
    (t: Tab) => (t === "components" ? { groups: componentGroups, cats: componentCategories, items: components } : { groups: domains, cats: widgetCategories, items: widgets }),
    [],
  );
  const navDomains: NavDomain[] = useMemo(() => {
    const { groups, cats, items } = shelfOf(tab);
    return groups.map((d) => ({
      slug: d.slug,
      name: d.name,
      count: items.filter((e) => e.domain === d.slug).length,
      categories: cats.filter((c) => c.domain === d.slug).map((c) => ({ slug: c.slug, name: c.name, count: countIn(items, c.slug, d.slug) })),
    }));
  }, [tab, shelfOf]);

  // 위젯 외 탭의 칩 목록. 섹션은 하나씩이라 개수를 적지 않아요
  const chips: SideItem[] = useMemo(() => {
    const flat = (rows: readonly { slug: string; label: string }[]) => [{ slug: "all", label: "전체" }, ...rows];
    if (tab === "harness") return flat(HARNESS_SECTIONS);
    if (tab === "icons") return flat(ICON_SECTIONS);
    if (tab === "tokens") return flat(TOKEN_SECTIONS);
    return [];
  }, [tab]);

  const choose = useCallback((next: Partial<View>) => {
    setView((v) => ({ ...v, cat: "all", ...next }));
    sheet.current?.scrollTo({ top: 0 });
  }, []);

  const inspect = (e: Entry) => {
    setPolish(false);
    setOpened(e);
  };
  const side = (where: NonNullable<typeof at>) =>
    opened ? <WidgetPanel key={opened.id} at={where} entry={opened} onClose={() => setOpened(null)} /> : polish ? <PolishPanel at={where} onClose={() => setPolish(false)} /> : <DialPanel at={where} onExport={() => setExporting(true)} />;

  const [domainSlug, categorySlug] = cat.split("/");
  const shelf = shelfOf(tab);
  const noun = tab === "components" ? "컴포넌트" : "위젯";
  const domainName = shelf.groups.find((d) => d.slug === domainSlug)?.name ?? "";

  const pick = (key: string) => {
    setView((v) => ({ ...v, cat: key }));
    sheet.current?.scrollTo({ top: 0 });
  };
  const jumpsOf = (slug: string) => shelf.cats.filter((c) => c.domain === slug && countIn(shelf.items, c.slug, slug) > 0).map((c) => ({ key: catKey(slug, c.slug), name: c.name }));

  const shelfView = () => {
    if (cat === "all") {
      return (
        <div className="flex flex-col gap-12">
          {shelf.groups.map((d, i) => {
            const own = shelf.items.filter((e) => e.domain === d.slug);
            return own.length ? (
              <section key={d.slug} aria-label={d.name}>
                <ShelfHead no={i + 1} name={d.name} count={own.length} jumps={jumpsOf(d.slug)} onJump={pick} />
                <Board entries={own} onInspect={inspect} />
              </section>
            ) : null;
          })}
        </div>
      );
    }
    const list = shelf.items.filter((e) => e.domain === domainSlug && (!categorySlug || e.category === categorySlug));
    const catName = shelf.cats.find((c) => c.domain === domainSlug && c.slug === categorySlug)?.name;
    return (
      <section aria-label={catName ?? domainName}>
        <ShelfHead no={shelf.groups.findIndex((d) => d.slug === domainSlug) + 1} name={catName ? `${domainName} · ${catName}` : domainName} count={list.length} jumps={catName ? undefined : jumpsOf(domainSlug)} onJump={pick} />
        <Board entries={list} onInspect={inspect} />
      </section>
    );
  };

  const body = () => {
    if (tab === "harness") return <Fettle section={cat} onSection={pick} />;
    if (tab === "icons") return <Icons section={cat} />;
    if (tab === "tokens") return <TokenBoards section={cat} />;
    return shelfView();
  };

  // 좁은 화면에서 왼쪽 메뉴를 대신하는 칩 줄. 분야를 먼저 고르면 그 분류가 이어서 나와요
  const chosenDomain = navDomains.find((d) => d.slug === domainSlug);
  const narrowChips =
    tab === "widgets" ? (
      <div className="flex flex-col gap-2 lg:hidden">
        <Chips items={[{ slug: "all", label: "전체", count: shelf.items.length }, ...navDomains.map((d) => ({ slug: d.slug, label: d.name, count: d.count }))]} value={domainSlug} onChange={(s) => setView((v) => ({ ...v, cat: s }))} />
        {chosenDomain ? <Chips items={[{ slug: chosenDomain.slug, label: "모두", count: chosenDomain.count }, ...chosenDomain.categories.map((c) => ({ slug: catKey(chosenDomain.slug, c.slug), label: c.name, count: c.count }))]} value={cat} onChange={(s) => setView((v) => ({ ...v, cat: s }))} /> : null}
      </div>
    ) : null;

  const [title, lead] = INTRO[tab];
  const stageNote = `다이얼이 칠하는 화면 · ${activePreset(dials)?.name ?? "직접 조정"} · ${dials.theme === "dark" ? "어둡게" : "밝게"}`;
  const stats = statsOf(noun, shelf.items.length, tab === "widgets" ? ["분야", domains.length] : ["묶음", componentGroups.length], tokens.fixes.length);
  // 머리는 탭마다 같은 리듬이에요. 위젯 첫 화면만 소개 한 장을 따로 써요
  const intro = tab === "widgets" && cat === "all" ? <Hero stats={stats} total={widgets.length} /> : <TabHead title={title} lead={lead} stats={tab === "components" ? stats : undefined} />;

  // 작품 영역 바로 위 한 줄: 왼쪽에 섹션 칩(없으면 소제목), 오른쪽에 지금 칠한 프리셋 안내
  const stageBar = (
    <div className="sc-stagebar">
      {chips.length ? <Chips items={chips} value={cat} onChange={pick} /> : <p className="sc-eyebrow">Stage</p>}
      <p className="sc-stagebar-note">{stageNote}</p>
    </div>
  );

  // 위젯 탭은 프리셋 탭이 꽂힌 작품 영역, 컴포넌트 탭은 묶음 색인 줄이 붙은 견본 판이에요
  const stage =
    tab === "widgets" ? (
      <div>
        <StageTabs />
        <div className="sc-stage p-4 md:p-6" data-finish={dials.finish} data-theme={dials.theme} style={tokens.vars as CSSProperties}>
          {body()}
        </div>
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        {stageBar}
        {tab === "components" ? (
          <div className="sc-stage" data-finish={dials.finish} data-theme={dials.theme} style={tokens.vars as CSSProperties}>
            <IndexStrip total={shelf.items.length} groups={navDomains} value={cat} onChange={pick} />
            <div className="p-4 md:p-6">{body()}</div>
          </div>
        ) : (
          <div className="sc-stage p-4 md:p-6" data-finish={dials.finish} data-theme={dials.theme} style={tokens.vars as CSSProperties}>
            {body()}
          </div>
        )}
      </div>
    );

  // 문서는 읽는 글이라 탭 머리와 작품 영역 없이 바로 놓아요
  const page =
    tab === "docs" ? (
      <motion.div key="docs" className="mt-6" {...FADE_IN}>
        <Docs scroller={sheet} />
      </motion.div>
    ) : (
      <>
        <motion.div key={`${tab}-${tab === "widgets" && cat === "all"}`} {...FADE_IN}>
          {intro}
        </motion.div>
        <motion.div key={tab === "components" ? tab : `${tab}/${cat}`} className={cn("flex flex-col gap-6", tab === "widgets" ? "mt-8" : "mt-5")} {...FADE_IN}>
          {narrowChips}
          {stage}
        </motion.div>
      </>
    );

  return (
    <div className="sc-ground flex h-dvh flex-col overflow-hidden">
      <Header
        tab={tab}
        onTab={(t) => choose({ tab: t })}
        polishOpen={polish}
        onPolish={() => {
          setOpened(null);
          setPolish((on) => !on);
        }}
      />

      {/* 머리줄은 고정이고 스크롤은 본문 영역에서만 해요. 다이얼과 위젯 상세는 옆에 붙는 유리 패널이에요 */}
      <div className="flex min-h-0 flex-1 flex-col px-2 pb-2 md:px-4 md:pb-4">
        <div className="flex min-h-0 flex-1 gap-3">
          <main className={cn("min-h-0 min-w-0 flex-1 overflow-hidden text-[var(--text-default)]", at === "full" && "hidden")} style={frame}>
            <div ref={sheet} className="h-full overflow-y-auto overscroll-contain px-2 pb-2 md:px-4">
              <div className="mx-auto w-full max-w-[1480px]">
                {tab === "widgets" ? (
                  <div className="lg:grid lg:grid-cols-[var(--nav-w)_minmax(0,1fr)] lg:gap-8 lg:transition-[grid-template-columns] lg:duration-300 motion-reduce:transition-none" style={{ "--nav-w": `${folded ? CAT_W.folded : CAT_W.open}px` } as CSSProperties}>
                    <CategoryNav heading="분야" total={shelf.items.length} domains={navDomains} value={cat} onChange={(k) => setView((v) => ({ ...v, cat: k }))} className="hidden lg:sticky lg:top-0 lg:block lg:max-h-[calc(100dvh-11rem)] lg:self-start lg:overflow-y-auto" />
                    <div className="min-w-0">{page}</div>
                  </div>
                ) : (
                  page
                )}
                <ShellFooter />
              </div>
            </div>
          </main>
          {at === "sidebar" || at === "full" ? side(at) : null}
        </div>
      </div>
      {at === "floating" || at === "sheet" ? side(at) : null}

      <AnimatePresence>{exporting ? <ExportDialog onClose={() => setExporting(false)} /> : null}</AnimatePresence>
      <Toasts />
    </div>
  );
}
