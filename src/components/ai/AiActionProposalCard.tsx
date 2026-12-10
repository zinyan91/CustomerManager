import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import type { AiWriteProposal } from '../../types/ai';
import { CollateralAssetTypeOptions } from '../collateral/CollateralAssetTypeOptions';

interface AiActionProposalCardProps {
  proposal: AiWriteProposal;
  onEditField: (proposalId: string, fieldKey: string, value: string) => void;
  onConfirm: (proposalId: string) => void;
  onDismiss: (proposalId: string) => void;
}

export function AiActionProposalCard({
  proposal,
  onEditField,
  onConfirm,
  onDismiss,
}: AiActionProposalCardProps) {
  const isEditable = proposal.status === 'pending' || proposal.status === 'error';
  const isSaving = proposal.status === 'saving';
  const isSaved = proposal.status === 'saved';

  const statusBadge =
    proposal.status === 'saved'
      ? { label: 'Đã cập nhật', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' }
      : proposal.status === 'saving'
        ? { label: 'Đang lưu...', cls: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-400/30' }
        : proposal.status === 'error'
          ? { label: 'Lỗi lưu', cls: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30' }
          : { label: 'Chờ xác nhận', cls: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30' };

  return (
    <div className="max-w-3xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/95 p-3.5 text-xs shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-700/70">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="px-2 py-0.5 rounded-md font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px]">
            {proposal.mode === 'create' ? 'Đề xuất tạo mới' : 'Đề xuất cập nhật'} · {proposal.targetLabel}
          </span>
          <span className={`px-2 py-0.5 rounded-md font-medium border text-[10px] ${statusBadge.cls}`}>
            {statusBadge.label}
          </span>
        </div>
        {isSaved && (
          <button
            type="button"
            onClick={() => onDismiss(proposal.id)}
            className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            Đóng thẻ
          </button>
        )}
      </div>

      <div className="font-semibold text-slate-900 dark:text-slate-100">{proposal.title}</div>

      <div className="space-y-2">
        {proposal.fields.map((field) => {
          const showDiff =
            proposal.mode === 'update' &&
            field.previousValue !== undefined &&
            field.previousValue !== field.value;

          return (
            <div key={field.key} className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1 sm:gap-2 items-start">
              <label
                htmlFor={`prop_${proposal.id}_${field.key}`}
                className="text-[11px] font-medium text-slate-500 dark:text-slate-400 pt-1"
              >
                {field.label}
              </label>
              <div className="space-y-1 min-w-0">
                {showDiff && (
                  <div className="text-[11px] text-slate-400 line-through truncate" title={field.previousValue}>
                    Cũ: {field.previousValue || '—'}
                  </div>
                )}
                {isEditable && field.editable ? (
                  proposal.target === 'tai-san-bao-dam' && field.key === 'AssetType' ? (
                    <select
                      id={`prop_${proposal.id}_${field.key}`}
                      value={field.value}
                      onChange={(e) => onEditField(proposal.id, field.key, e.target.value)}
                      className="w-full px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:outline-hidden focus:border-teal-600"
                    >
                      <CollateralAssetTypeOptions currentValue={field.value} />
                    </select>
                  ) : field.inputType === 'textarea' ? (
                    <textarea
                      id={`prop_${proposal.id}_${field.key}`}
                      rows={2}
                      value={field.value}
                      onChange={(e) => onEditField(proposal.id, field.key, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:outline-hidden focus:border-teal-600"
                    />
                  ) : (
                    <input
                      id={`prop_${proposal.id}_${field.key}`}
                      type="text"
                      value={field.value}
                      onChange={(e) => onEditField(proposal.id, field.key, e.target.value)}
                      className="w-full px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:outline-hidden focus:border-teal-600"
                    />
                  )
                ) : (
                  <div className="py-1 text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                    {field.value || '—'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {proposal.error && (
        <div
          role="alert"
          className="flex items-start gap-1.5 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-[11px]"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{proposal.error}</span>
        </div>
      )}

      {proposal.summary && (
        <div className="flex items-start gap-1.5 p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-[11px]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{proposal.summary}</span>
        </div>
      )}

      {!isSaved && (
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onDismiss(proposal.id)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 font-medium cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onConfirm(proposal.id)}
            className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Xác nhận lưu</span>
          </button>
        </div>
      )}
    </div>
  );
}
