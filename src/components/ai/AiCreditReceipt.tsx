import { CheckCircle2, RotateCcw, X } from 'lucide-react';
import type { creditReceipt } from '../../lib/creditReceipt';

type Receipt = ReturnType<typeof creditReceipt>;

function Fields({ fields }: { fields: Receipt['customer'] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-1 text-xs leading-5">
      {fields.map(({ label, value }) => (
        <div className="contents" key={label}>
          <dt className="text-ink-muted">{label}</dt>
          <dd className="break-words font-medium text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AiCreditReceipt({ summary, receipt, onReopen, onDismiss }: {
  summary: string;
  receipt: Receipt;
  onReopen?: () => void;
  onDismiss: () => void;
}) {
  return (
    <article className="ml-10 mr-auto max-w-3xl space-y-2 rounded-xl border border-line bg-panel p-3">
      <div className="flex items-center gap-2">
        <span role="status" className="mr-auto inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 size={15} />{summary}
        </span>
        {onReopen && <button type="button" aria-label="Mở lại bản nháp" onClick={onReopen} className="cursor-pointer p-1 text-ink-muted"><RotateCcw size={15} /></button>}
        <button type="button" aria-label="Đóng tin nhắn" onClick={onDismiss} className="cursor-pointer p-1 text-ink-muted"><X size={15} /></button>
      </div>
      {receipt.customer.length > 0 && <Fields fields={receipt.customer} />}
      {receipt.collaterals.map(({ title, fields }) => (
        <section key={title} className="border-t border-line pt-2">
          <h4 className="mb-1 text-xs font-semibold">{title}</h4>
          <Fields fields={fields} />
        </section>
      ))}
    </article>
  );
}
