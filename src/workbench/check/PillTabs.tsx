/** 회색 트랙 알약 탭. 고른 것은 흰 칩이에요. 상자 머리(.wb-ph)의 한 칸으로 써요 */
export function PillTabs<T extends string>({ label, id, tabs, value, onChange, className }: { label: string; id: string; tabs: { value: T; label: string; n?: string }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={`ck-tabs${className ? ` ${className}` : ""}`} role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" id={`${id}-${t.value}`} aria-selected={value === t.value} aria-controls={`${id}-p`} tabIndex={value === t.value ? 0 : -1} onClick={() => onChange(t.value)}>
          {t.label}
          {t.n ? <span className="ck-tabs-n tabular">{t.n}</span> : null}
        </button>
      ))}
    </div>
  );
}
