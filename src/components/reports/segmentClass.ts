/** Nút trong nhóm chọn một (lọc nhóm nợ, đổi bảng con) của Trung tâm báo cáo. */
export const segmentClass = (on: boolean) =>
  `px-3 py-1.5 rounded-[var(--r-control)] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
    on ? 'bg-accent text-accent-ink shadow-2xs' : 'text-ink-muted hover:bg-panel hover:text-ink'
  }`;
