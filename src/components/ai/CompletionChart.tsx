import type { completionBars } from '../../lib/ai/reportChart';

export function CompletionChart({ bars }: { bars: ReturnType<typeof completionBars> }) {
  if (!bars.length) return null;
  return (
    <figure className="my-4 space-y-2 text-sm tabular-nums">
      <figcaption className="font-semibold">Mức hoàn thành kế hoạch</figcaption>
      {bars.map(({ label, value, width, target, rate }, i) => (
        <div key={i} className="grid grid-cols-[minmax(5rem,1fr)_2fr_4.75rem] items-center gap-2">
          <span className="break-words">{label}</span>
          <div aria-hidden="true" className="relative h-3 rounded-sm bg-slate-200 dark:bg-slate-700">
            <div style={{ width: width + '%' }} className={rate >= 100 ? 'h-full rounded-sm bg-emerald-600 dark:bg-emerald-400' : 'h-full rounded-sm bg-blue-600 dark:bg-blue-400'} />
            {target < 100 && <span className="absolute -inset-y-1 border-l border-slate-900 dark:border-white" style={{ left: target + '%' }} />}
          </div>
          <span className="text-right font-semibold">{value}</span>
        </div>
      ))}
    </figure>
  );
}
