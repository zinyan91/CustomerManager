export type ControlTone = 'accent' | 'pos' | 'warn' | 'neg';

const SUB_TAB_ACTIVE: Record<ControlTone, string> = {
  accent: 'border-accent text-accent',
  pos: 'border-pos text-pos',
  warn: 'border-warn text-warn',
  neg: 'border-neg text-neg',
};

const CHIP_ACTIVE: Record<ControlTone, string> = {
  accent: 'bg-accent-soft border-accent/50 text-accent shadow-2xs',
  pos: 'bg-pos-soft border-pos/50 text-pos shadow-2xs',
  warn: 'bg-warn-soft border-warn/50 text-warn shadow-2xs',
  neg: 'bg-neg-soft border-neg/50 text-neg shadow-2xs',
};

/** Nút trong nhóm chọn một (lọc nhóm nợ, đổi bảng con) của Trung tâm báo cáo. */
export const segmentClass = (on: boolean) =>
  `px-3 py-1.5 rounded-[var(--r-control)] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
    on ? 'bg-accent text-accent-ink shadow-2xs' : 'text-ink-muted hover:bg-panel hover:text-ink'
  }`;

/** Sub-tab cấp 2 kiểu gạch chân 2px, tách biệt rõ với tab cấp trang. */
export const subTabClass = (active: boolean, tone: ControlTone = 'accent') =>
  `px-3 py-2 -mb-px border-b-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
    active ? SUB_TAB_ACTIVE[tone] : 'border-transparent text-ink-muted hover:text-ink hover:border-line-strong'
  }`;

/** Chip lọc cấp 3 viền + nền nhạt theo ngữ nghĩa. */
export const filterChipClass = (active: boolean, tone: ControlTone = 'accent') =>
  `px-2.5 py-1 rounded-[var(--r-control)] border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
    active ? CHIP_ACTIVE[tone] : 'border-transparent text-ink-muted hover:bg-panel hover:text-ink'
  }`;
