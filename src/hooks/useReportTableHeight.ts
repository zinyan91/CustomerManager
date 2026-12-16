import { useLayoutEffect, useRef } from 'react';

export function useReportTableHeight() {
  const tableRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const footer = footerRef.current;
    const viewport = window.visualViewport;
    let frame = 0;

    const measure = () => {
      if (!table.getClientRects().length) return;
      const top = table.getBoundingClientRect().top + window.scrollY;
      const height = (viewport?.height ?? window.innerHeight) - top - (footer?.offsetHeight ?? 0) - 8;
      const maximum = `${Math.floor(height)}px`;
      if (table.style.getPropertyValue('--report-table-max-height') !== maximum) {
        table.style.setProperty('--report-table-max-height', maximum);
      }
    };
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measure);
    };

    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
    const container = table.parentElement;
    const panel = table.closest('[role="tabpanel"]') ?? container;
    if (panel) observer?.observe(panel);
    if (container && container !== panel) observer?.observe(container);
    if (footer) observer?.observe(footer);
    window.addEventListener('resize', schedule);
    viewport?.addEventListener('resize', schedule);

    return () => {
      observer?.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      viewport?.removeEventListener('resize', schedule);
    };
  }, []);

  return { tableRef, footerRef };
}
