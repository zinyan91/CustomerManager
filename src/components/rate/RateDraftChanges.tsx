import { formatDraftValue, type RateProgramChange } from '../../lib/rateProgramDraft';

interface Props {
  changes: RateProgramChange[];
  previousLabel: string | null;
}

/** Danh sách ô khác kỳ trước, để người xác nhận rà lần cuối với văn bản gốc. */
export function RateDraftChanges({ changes, previousLabel }: Props) {
  const caption = previousLabel ? `Khác ${previousLabel}` : 'Chưa có kỳ trước để so; đây là toàn bộ số liệu';
  if (changes.length === 0) {
    return <p className="text-xs text-ink-muted">{previousLabel ? `Không khác ${previousLabel} ô nào.` : 'Bản nháp chưa có số liệu.'}</p>;
  }
  return (
    <div className="max-h-[50vh] overflow-y-auto">
      <table className="w-full border-collapse text-xs">
        <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption} ({changes.length} ô)</caption>
        <thead>
          <tr className="border-b border-line text-left text-ink-muted">
            <th scope="col" className="px-1.5 py-1.5 font-semibold">Phần</th>
            <th scope="col" className="px-1.5 py-1.5 font-semibold">Dòng</th>
            <th scope="col" className="px-1.5 py-1.5 font-semibold">Cột</th>
            <th scope="col" className="px-1.5 py-1.5 text-right font-semibold">Kỳ trước</th>
            <th scope="col" className="px-1.5 py-1.5 text-right font-semibold">Bản nháp</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((c, i) => (
            <tr key={i} className="border-b border-line/60">
              <td className="px-1.5 py-1 text-ink-muted">{c.section}</td>
              <td className="px-1.5 py-1 text-ink">{c.row}</td>
              <td className="px-1.5 py-1 text-ink">{c.field}</td>
              <td className="px-1.5 py-1 text-right tabular-nums text-ink-muted">{formatDraftValue(c.kind, c.before)}</td>
              <td className="px-1.5 py-1 text-right font-semibold tabular-nums text-ink">{formatDraftValue(c.kind, c.after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
