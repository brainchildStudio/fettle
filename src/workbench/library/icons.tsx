const base = { width: 14, height: 14, viewBox: "0 0 14 14", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const SearchIcon = () => (
  <svg {...base}>
    <circle cx="6.2" cy="6.2" r="3.8" />
    <path d="m9.2 9.2 2.8 2.8" />
  </svg>
);
export const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg {...base} width={12} height={12} viewBox="0 0 12 12" style={{ transform: open ? "rotate(90deg)" : "none" }}>
    <path d="m4.4 2.6 3.4 3.4-3.4 3.4" />
  </svg>
);
export const CopyIcon = () => (
  <svg {...base}>
    <rect x="4.6" y="4.6" width="6.6" height="6.6" rx="1.6" />
    <path d="M9.4 4.6V3.4a1.2 1.2 0 0 0-1.2-1.2H3.4a1.2 1.2 0 0 0-1.2 1.2v4.8a1.2 1.2 0 0 0 1.2 1.2h1.2" />
  </svg>
);
export const CheckIcon = () => (
  <svg {...base}>
    <path d="m3 7.4 2.5 2.5L11 4.2" />
  </svg>
);
export const CloseIcon = () => (
  <svg {...base}>
    <path d="m3.2 3.2 7.6 7.6M10.8 3.2l-7.6 7.6" />
  </svg>
);
export const ResetIcon = () => (
  <svg {...base}>
    <path d="M2.6 7a4.4 4.4 0 1 0 1.4-3.2" />
    <path d="M2.4 2.2v2.6h2.6" />
  </svg>
);
export const ReplayIcon = ({ spin }: { spin?: boolean }) => (
  <svg {...base} className={spin ? "wl-spin" : undefined}>
    <path d="M11.4 7A4.4 4.4 0 1 1 10 3.8" />
    <path d="M11.6 1.8v2.8H8.8" />
  </svg>
);
export const SunIcon = () => (
  <svg {...base}>
    <circle cx="7" cy="7" r="2.4" />
    <path d="M7 1.6v1.1M7 11.3v1.1M1.6 7h1.1M11.3 7h1.1M3.2 3.2l.8.8M10 10l.8.8M10.8 3.2 10 4M4 10l-.8.8" />
  </svg>
);
export const MoonIcon = () => (
  <svg {...base}>
    <path d="M11.4 8.2A4.8 4.8 0 0 1 5.8 2.6a4.8 4.8 0 1 0 5.6 5.6Z" />
  </svg>
);
export const DownloadIcon = () => (
  <svg {...base}>
    <path d="M7 2v7M4.2 6.4 7 9.2l2.8-2.8M2.8 11.6h8.4" />
  </svg>
);
