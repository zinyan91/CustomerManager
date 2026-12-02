import { AlertCircle, CheckCircle2, FileText, Loader2, X } from 'lucide-react';
import type { RateProposal } from '../../hooks/useAiRateProposals';
import { KIND_LABELS } from '../../lib/rateQuote';
import { formatDraftValue } from '../../lib/rateProgramDraft';
import { RateDraftChanges } from '../rate/RateDraftChanges';

interface Props {
  proposal: RateProposal;
  onRecord: (id: string) => void;
  onDismiss: (id: string) => void;
}

/**
 * Thẻ AI đọc công văn lãi suất: số hiệu, hiệu lực, các ô khác kỳ trước và chỗ AI soát lại thấy lệch.
 * Bấm ghi chỉ tạo bản nháp; số liệu chỉ dùng chào khách sau khi admin xác nhận đã đối chiếu.
 */
export function AiRateProgramCard({ proposal, onRecord, onDismiss }: Props) {
  const { id, attachment, status, extraction, data, previous, changes, blockers, issues, checkError, error } = proposal;
  const program = data?.program;
  const uncertain = extraction?.uncertain ?? [];
  const canRecord = status === 'ready' && blockers.length === 0;

  return (
    <div className="max-w-3xl mr-auto ml-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-3 text-xs shadow-2xs">
      <div className="flex items-center gap-2 mb-2">
        <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span className="flex-1 truncate font-semibold text-slate-800 dark:text-slate-200" title={attachment.name}>
          Nhập công văn lãi suất: {attachment.name}
        </span>
        {status !== 'saving' && (
          <button type="button" onClick={() => onDismiss(id)} aria-label="Bỏ đề xuất" className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {status === 'reading' && (
        <div role="status" className="flex items-center gap-2 text-slate-500 py-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          AI đang đọc công văn...
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="flex items-start gap-1.5 text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {extraction && program && (
        <>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 mb-3">
            <div>
              <dt className="text-[10px] font-semibold text-slate-500">Số văn bản</dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100">{formatDraftValue('text', program.DocumentNumber ?? null)}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold text-slate-500">Loại</dt>
              <dd className="text-slate-900 dark:text-slate-100">{KIND_LABELS[extraction.kind]}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold text-slate-500">Hiệu lực</dt>
              <dd className="tabular-nums text-slate-900 dark:text-slate-100">
                {formatDraftValue('date', program.EffectiveFrom ?? null)} – {formatDraftValue('date', program.EffectiveTo ?? null)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold text-slate-500">Kỳ trước</dt>
              <dd className="text-slate-900 dark:text-slate-100">{previous?.DocumentNumber ?? '-'}</dd>
            </div>
          </dl>

          <RateDraftChanges changes={changes} previousLabel={previous ? `${previous.DocumentNumber} (kỳ trước)` : null} />

          {status === 'checking' && (
            <div role="status" className="mt-2 flex items-center gap-2 text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              AI đang soát lại từng ô với văn bản...
            </div>
          )}

          {(uncertain.length > 0 || (issues?.length ?? 0) > 0 || checkError) && (
            <section aria-label="Chỗ cần xem lại" className="mt-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2 text-amber-900 dark:text-amber-200">
              <h4 className="font-bold mb-1">Chỗ cần xem lại với văn bản</h4>
              <ul className="list-disc pl-4 space-y-0.5">
                {uncertain.map((u, i) => <li key={`u${i}`}>{u}</li>)}
                {issues?.map((x, i) => (
                  <li key={`i${i}`}>{x.where}: văn bản ghi <b>{x.document}</b>, đã trích <b>{x.extracted}</b></li>
                ))}
                {checkError && <li>{checkError} Đối chiếu kỹ hơn khi xác nhận.</li>}
              </ul>
            </section>
          )}
          {status === 'ready' && issues?.length === 0 && uncertain.length === 0 && !checkError && (
            <p className="mt-2 text-slate-500">AI soát lại không thấy ô nào lệch văn bản. Người xác nhận vẫn phải đối chiếu.</p>
          )}

          {blockers.length > 0 && (
            <ul role="alert" className="mt-2 space-y-0.5 text-rose-700 dark:text-rose-300">
              {blockers.map((b, i) => <li key={i}>{b}</li>)}
            </ul>
          )}
          {error && status !== 'error' && <p role="alert" className="mt-2 text-rose-700 dark:text-rose-300">{error}</p>}

          {status === 'saved' ? (
            <p role="status" className="mt-3 flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Đã ghi bản nháp, chưa dùng chào khách. Mở <b>Chào lãi suất</b>, phần quản trị, chọn bản nháp và bấm "Sửa số liệu và xác nhận".
              </span>
            </p>
          ) : (
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => onDismiss(id)} disabled={status === 'saving'} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50">
                Bỏ qua
              </button>
              <button type="button" onClick={() => onRecord(id)} disabled={!canRecord} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                {status === 'saving' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Ghi bản nháp
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
