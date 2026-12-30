import { Fragment, useRef, useState, useLayoutEffect } from "react";
import { ArrowRight20Regular, Checkmark16Filled } from "@fluentui/react-icons";
// 공통 조각
import { cn } from "@/ui/cn";
import { TransferConfirmAfter } from "../../fixtures/transfer-confirm.after";
import { TransferConfirmBefore } from "../../fixtures/transfer-confirm.before";
import { TransferConfirmFinal } from "../../fixtures/transfer-confirm.final";
import { HARNESS } from "./data.generated";
import { motion, AnimatePresence } from "motion/react";
import { AnimatedNumber } from "@/motion/animated-number";

type Viol = { line: number; col: number; rule: string; severity: string; message: string; how: string; fixable: boolean; element: number };
type Meta = { tag: string; text: string };
const BEFORE: readonly Viol[] = HARNESS.fixture.before.violations;
const AFTER: readonly Viol[] = HARNESS.fixture.after.violations;
const AUTO_FIXED = BEFORE.length - AFTER.length;

type Step = "before" | "after" | "final";
const STEPS: { key: Step; label: string; sub: string; count: number; via?: string; drop?: number }[] = [
  { key: "before", label: "고치기 전", sub: "규칙을 어긴 화면", count: BEFORE.length },
  { key: "after", label: "자동 수정 뒤", sub: "ds-lint --fix 한 번", count: AFTER.length, via: "자동 수정", drop: AUTO_FIXED },
  { key: "final", label: "손질 뒤", sub: "남은 것을 직접 고침", count: 0, via: "직접 고침", drop: AFTER.length },
];
const STAGE: Record<Step, () => React.JSX.Element> = { before: TransferConfirmBefore, after: TransferConfirmAfter, final: TransferConfirmFinal };

const tone = (severity: string) => (severity === "error" ? "text-status-negative ring-status-negative" : "text-status-warning ring-status-warning");

/** 같은 요소에 걸린 위반을 한 묶음으로 본다. 핀 하나가 요소 하나예요. */
type Group = { el: number; label: string; severity: string; items: Viol[] };
function groupOf(list: readonly Viol[], meta: readonly Meta[]): Group[] {
  const by = new Map<number, Viol[]>();
  for (const v of list) by.set(v.element, [...(by.get(v.element) ?? []), v]);
  return [...by]
    .sort((a, b) => a[0] - b[0])
    .map(([el, items]) => {
      const m = meta[el];
      return { el, label: m ? `<${m.tag}>${m.text ? ` ${m.text}` : ""}` : "요소", severity: items.some((v) => v.severity === "error") ? "error" : "warn", items };
    });
}
const LIST: Record<Step, readonly Viol[]> = { before: BEFORE, after: AFTER, final: AFTER };
const GROUPS: Record<Step, Group[]> = {
  before: groupOf(BEFORE, HARNESS.fixture.before.elements),
  after: groupOf(AFTER, HARNESS.fixture.after.elements),
  final: groupOf(AFTER, HARNESS.fixture.after.elements),
};

function Pin({ n, severity, on, className, style, onEnter, onLeave }: { n: number; severity: string; on: boolean; className?: string; style?: React.CSSProperties; onEnter?: () => void; onLeave?: () => void }) {
  return (
    <span aria-hidden style={style} onMouseEnter={onEnter} onMouseLeave={onLeave} className={cn("grid size-5 place-items-center rounded-full bg-raised text-xs font-bold tabular ring-2 transition-transform duration-mid", tone(severity), on && "scale-125", className)}>
      {n}
    </span>
  );
}

/** 규칙별 개수 */
function RuleCounts({ list }: { list: readonly Viol[] }) {
  const by = new Map<string, number>();
  for (const v of list) by.set(v.rule, (by.get(v.rule) ?? 0) + 1);
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
      {[...by]
        .sort((a, b) => b[1] - a[1])
        .map(([rule, n]) => (
          <li key={rule} className="text-xs text-secondary">
            <span className="font-mono">{rule}</span> <span className="font-semibold tabular text-heading">{n}</span>
          </li>
        ))}
    </ul>
  );
}

type Box = { x: number; y: number; h: number; w: number };

/**
 * 시연 화면 위에 위반 표시를 붙인다. 호스트 태그만 쓴 화면이라 k 번째 요소가 k 번째 JSX 여는 태그예요.
 * mini 는 단계 줄에 놓는 작은 그림이에요. 번호 대신 점만 찍고, 안의 버튼은 눌리지 않아요.
 */
function Screen({ step, mini = false, hover = null, setHover }: { step: Step; mini?: boolean; hover?: number | null; setHover?: (g: number | null) => void }) {
  const groups = GROUPS[step];
  const fixRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [pins, setPins] = useState<{ x: number; y: number }[]>([]);
  const outerRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: mini ? 0.3 : 1, w: 340, h: 0 });
  const Comp = STAGE[step];
  const min = mini ? 0.2 : 0.5;
  const max = mini ? 0.62 : 1;
  const dot = mini ? 8 : 22;

  // 자리가 좁으면 화면 그림을 줄여서 가로 스크롤 없이 한 장이 다 보이게 해요
  useLayoutEffect(() => {
    const outer = outerRef.current;
    const fix = fixRef.current;
    if (!outer || !fix) return;
    const run = () => {
      const natural = fix.offsetWidth || 340;
      const scale = Math.min(max, Math.max(min, outer.clientWidth / natural));
      setFit((f) => (f.scale === scale && f.w === natural && f.h === fix.offsetHeight ? f : { scale, w: natural, h: fix.offsetHeight }));
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(outer);
    ro.observe(fix);
    return () => ro.disconnect();
  }, [step, min, max]);

  useLayoutEffect(() => {
    const measure = () => {
      const fix = fixRef.current;
      const wrap = wrapRef.current;
      if (!fix || !wrap) return;
      const els = fix.querySelectorAll("*");
      const w = wrap.getBoundingClientRect();
      const bs = groups.map((g) => {
        const r = els[g.el]?.getBoundingClientRect();
        return r ? { x: r.left - w.left, y: r.top - w.top, w: r.width, h: r.height } : { x: 0, y: 0, w: 0, h: 0 };
      });
      // 요소의 오른쪽 위 모서리에 걸고, 다른 표시와 겹치면 왼쪽으로 비켜 줘요
      const placed: { x: number; y: number }[] = [];
      const ps = bs.map((b) => {
        let x = Math.min(w.width - dot, b.x + b.w - dot * 0.64);
        const y = Math.max(0, b.y - dot * 0.36);
        while (placed.some((p) => Math.abs(p.x - x) < dot && Math.abs(p.y - y) < dot) && x > 0) x -= dot;
        placed.push({ x, y });
        return { x, y };
      });
      setBoxes(bs);
      setPins(ps);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (fixRef.current) ro.observe(fixRef.current);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [step, groups, fit.scale, dot]);

  const hb = hover === null ? null : boxes[hover];
  return (
    <div ref={outerRef} className="w-full" inert={mini} aria-hidden={mini || undefined}>
      <div ref={wrapRef} className="relative mx-auto" style={{ width: fit.w * fit.scale, height: fit.h ? fit.h * fit.scale : undefined }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} ref={fixRef} className="w-fit origin-top-left" style={{ scale: fit.scale }} animate={{ opacity: 1 }} initial={{ opacity: 0 }} transition={{ duration: 0.2 }} exit={{ opacity: 0 }}>
            <Comp />
          </motion.div>
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {hb ? <span className="absolute rounded-[2px] outline-2 -outline-offset-1 outline-accent" style={{ left: hb.x, top: hb.y, width: hb.w, height: hb.h, outlineStyle: "dashed" }} /> : null}
          {step === "final"
            ? null
            : groups.map((g, i) =>
                mini ? (
                  <span key={g.el} className={cn("absolute size-2 rounded-full ring-1 ring-raised", g.severity === "error" ? "bg-status-negative" : "bg-status-warning")} style={{ left: pins[i]?.x ?? 0, top: pins[i]?.y ?? 0, opacity: pins[i] ? 1 : 0 }} />
                ) : (
                  <Pin key={g.el} n={i + 1} severity={g.severity} on={hover === i} className="pointer-events-auto absolute" style={{ left: pins[i]?.x ?? 0, top: pins[i]?.y ?? 0, opacity: pins[i] ? 1 : 0 }} onEnter={() => setHover?.(i)} onLeave={() => setHover?.(null)} />
                ),
              )}
        </div>
      </div>
    </div>
  );
}

/** 위반 한 건이 한 칸이에요. 단계가 넘어가면 고친 칸의 색이 바뀌어요 */
function Cells({ step }: { step: Step }) {
  const left = step === "before" ? BEFORE.length : step === "after" ? AFTER.length : 0;
  const legend = [
    { label: "남은 위반", n: left, dot: "bg-status-negative" },
    { label: "자동 수정", n: step === "before" ? 0 : AUTO_FIXED, dot: "bg-accent" },
    { label: "직접 고침", n: step === "final" ? AFTER.length : 0, dot: "bg-status-positive" },
  ];
  return (
    <div>
      <div role="img" aria-label={`위반 ${BEFORE.length}건 가운데 남은 위반 ${left}건`} className="flex h-3 gap-px @2xl:gap-1">
        {BEFORE.map((_, i) => {
          const auto = i < AUTO_FIXED;
          const fixed = step === "final" || (step === "after" && auto);
          return <span key={i} className={cn("min-w-0 flex-1 rounded-[1px] transition-colors duration-slow", !fixed ? "bg-status-negative" : auto ? "bg-accent" : "bg-status-positive")} style={{ transitionDelay: `${i * 12}ms` }} />;
        })}
      </div>
      <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-5 gap-y-1 p-0">
        {legend.map((l) => (
          <li key={l.label} className={cn("flex items-center gap-2 text-xs", l.n ? "text-heading" : "text-tertiary")}>
            <span aria-hidden className={cn("size-2 rounded-[1px]", l.dot, !l.n && "opacity-40")} />
            {l.label} <span className="font-semibold tabular">{l.n}건</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GroupRow({ g, n, done, on, setHover, i }: { g: Group; n: number; done: boolean; on: boolean; setHover: (i: number | null) => void; i: number }) {
  return (
    <li onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className={cn("border-b border-line px-2 py-3 transition-colors duration-mid last:border-b-0", on && "bg-accent-soft")}>
      <div className="flex items-center gap-2">
        {done ? (
          <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-status-positive text-accent-on">
            <Checkmark16Filled className="size-3" />
          </span>
        ) : (
          <Pin n={n} severity={g.severity} on={false} className="shrink-0" />
        )}
        <code className="min-w-0 truncate font-mono text-xs font-semibold text-heading">{g.label}</code>
        <span className="text-xs text-tertiary tabular">{g.items.length}건</span>
      </div>
      <ul className="m-0 mt-2 list-none space-y-3 p-0 pl-7">
        {g.items.map((v, k) => (
          <li key={k}>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <code className="font-mono text-xs font-semibold text-accent-text">{v.rule}</code>
              <span className="text-xs text-tertiary tabular">{v.line}줄</span>
              {!done && v.fixable ? <span className="rounded-full bg-accent-soft px-2 text-xs font-semibold text-accent-text">자동 수정</span> : null}
            </div>
            <p className="m-0 mt-1 text-base text-heading">{v.message}</p>
            <p className="m-0 mt-1 text-xs text-secondary">
              {done ? "고친 내용: " : "고치는 법: "}
              {v.how}
            </p>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function BeforeAfter() {
  const [step, setStep] = useState<Step>("before");
  const list = LIST[step];
  const groups = GROUPS[step];
  // 마우스를 올린 묶음 번호
  const [hover, setHover] = useState<number | null>(() => null);
  const pick = (s: Step) => {
    setHover(null);
    setStep(s);
  };

  const headline =
    step === "before"
      ? `규칙 위반 ${BEFORE.length}건이에요`
      : step === "after"
        ? `자동으로 ${AUTO_FIXED}건을 고치고 ${AFTER.length}건이 남았어요`
        : `남은 ${AFTER.length}건을 직접 고쳐서 0건이 됐어요`;

  return (
    <div>
      {/* 세 단계를 나란히 놓은 줄. 점이 줄어드는 것만 봐도 흐름이 읽혀요 */}
      <div role="radiogroup" aria-label="고치는 단계" className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-1 @2xl:gap-x-4">
        {STEPS.map((s, i) => {
          const on = step === s.key;
          return (
            <Fragment key={s.key}>
              {i > 0 ? (
                <div aria-hidden className="flex flex-col items-center gap-1 self-center text-center">
                  <span className="sc-eyebrow hidden @3xl:block">{s.via}</span>
                  <ArrowRight20Regular className="text-tertiary" />
                  <span className="hidden text-xs font-semibold text-heading tabular @3xl:block">-{s.drop}건</span>
                </div>
              ) : null}
              <div className="flex min-w-0 flex-col">
                <button type="button" role="radio" aria-checked={on} onClick={() => pick(s.key)} className={cn("block min-h-11 w-full cursor-pointer border-0 border-t-2 bg-transparent p-0 pt-3 text-left transition-colors duration-mid", on ? "border-accent" : "border-line hover:border-line-strong")}>
                  <span className="sc-eyebrow block tabular">0{i + 1}</span>
                  <span className={cn("mt-1 block text-xs font-semibold @2xl:text-base", on ? "text-heading" : "text-secondary")}>{s.label}</span>
                  <span className={cn("mt-2 flex items-baseline gap-1", s.count === 0 ? "text-status-positive" : "text-heading")}>
                    <AnimatedNumber value={s.count} className="num-lg" />
                    <span className="text-base font-semibold">건</span>
                  </span>
                </button>
                <div onClick={() => pick(s.key)} className={cn("hx-desk relative mt-3 grow cursor-pointer p-2 transition-shadow duration-mid @2xl:p-4", on ? "ring-2 ring-accent" : "ring-1 ring-line hover:ring-line-strong")}>
                  <Screen step={s.key} mini />
                  {s.key === "final" ? (
                    <span aria-hidden className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-status-positive text-accent-on @2xl:top-3 @2xl:right-3">
                      <Checkmark16Filled className="size-3" />
                    </span>
                  ) : null}
                </div>
                <p className="m-0 mt-2 hidden text-xs text-secondary @2xl:block">{s.sub}</p>
              </div>
            </Fragment>
          );
        })}
      </div>

      <div className="mt-6">
        <Cells step={step} />
      </div>

      {/* 고른 단계를 크게 보는 자리 */}
      <div className="mt-8 grid gap-6 border-t border-line pt-6 @4xl:grid-cols-[404px_minmax(0,1fr)] @4xl:gap-8">
        <div className="min-w-0">
          <div className="hx-desk p-2 @2xl:p-6">
            <Screen step={step} hover={hover} setHover={setHover} />
          </div>
          <p className="m-0 mt-2 text-xs text-tertiary">fixtures/transfer-confirm.{step}.tsx 를 그대로 그린 화면이에요. 핀 하나가 요소 하나예요.</p>
        </div>

        <div className="min-w-0">
          <p className="sc-eyebrow">{STEPS.find((s) => s.key === step)?.label}</p>
          <h3 className="m-0 mt-2 text-[18px] font-bold text-heading">{headline}</h3>
          {step === "final" ? <p className="m-0 mt-2 text-base text-secondary">아래는 자동 수정이 못 건드려서 손으로 고친 항목이에요. 색 대비, 누르는 크기, 이름이 없는 버튼, 말투는 값을 정하는 사람이 필요해요.</p> : null}
          {step === "after" ? <p className="m-0 mt-2 text-base text-secondary">글자 크기, 간격, 숫자 정렬, 버튼 문구는 규칙이 값을 알아서 바로 고쳤어요. 일부만 바꾸면 글자가 안 보이게 되는 색과 판단이 필요한 항목은 남겼어요.</p> : null}
          <div className="mt-3">
            <RuleCounts list={list} />
          </div>
          <ol className="m-0 mt-4 max-h-[480px] list-none overflow-y-auto border-t border-line-strong p-0 pr-1">
            {groups.map((g, i) => (
              <GroupRow key={`${step}-${g.el}`} g={g} n={i + 1} i={i} done={step === "final"} on={hover === i} setHover={setHover} />
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
