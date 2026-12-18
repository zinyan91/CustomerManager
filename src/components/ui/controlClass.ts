// Một bộ kiểu dáng cho mọi ô nhập (Input, Select, Textarea, DateInput) để form không chỗ to chỗ nhỏ.
// Select dùng py-[7px] vì trình duyệt tự cộng thêm 2px bên trong ô chọn.
export function controlClass(hasError = false, padY = 'py-2'): string {
  return `w-full rounded-[var(--r-control)] px-3 ${padY} text-xs font-semibold text-ink bg-surface/80 hover:bg-surface border transition-colors shadow-2xs placeholder:text-ink-faint focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 disabled:opacity-50 disabled:cursor-not-allowed ${
    hasError ? 'border-neg focus:border-neg focus:ring-neg/30' : 'border-line/70'
  }`;
}
