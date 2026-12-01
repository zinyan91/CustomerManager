import type { FormEvent } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAiKeyConfig } from '../../hooks/useAiKeyConfig';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { primaryBtn, secondaryBtn } from '../admin/tableStyles';
import { ConfigCard } from '../storage/ConfigCard';

function AiConfigBody() {
  const cfg = useAiKeyConfig(true);
  const showForm = cfg.activated === false || cfg.editing;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void cfg.submitKey();
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Trợ lý AI" />

      <div className="max-w-xl">
        <ConfigCard title="Khóa Gemini API">
          {cfg.loading && (
            <div className="flex items-center gap-2 text-sm text-ink-muted">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang kiểm tra trạng thái...</span>
            </div>
          )}

          {!cfg.loading && cfg.loadError && (
            <div className="space-y-3">
              <div role="alert" className="flex items-start gap-2 text-sm text-neg">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{cfg.loadError}</span>
              </div>
              <button type="button" onClick={() => void cfg.reload()} className={secondaryBtn}>
                Thử lại
              </button>
            </div>
          )}

          {!cfg.loading && !cfg.loadError && cfg.activated === true && !cfg.editing && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-medium text-pos">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Đã kích hoạt</span>
                </div>
                <button type="button" onClick={cfg.openChangeKey} className={secondaryBtn}>
                  Đổi khóa
                </button>
              </div>
              {cfg.savedNotice && (
                <p role="status" className="text-sm font-medium text-pos">
                  {cfg.savedNotice}
                </p>
              )}
            </div>
          )}

          {!cfg.loading && !cfg.loadError && showForm && (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="gemini-api-key" className="block text-sm font-medium text-ink">
                  Khóa Gemini API
                </label>
                <div className="relative flex items-center">
                  <KeyRound className="w-4 h-4 text-ink-faint absolute left-3 pointer-events-none" aria-hidden="true" />
                  <input
                    id="gemini-api-key"
                    type="password"
                    autoComplete="new-password"
                    spellCheck={false}
                    value={cfg.keyInput}
                    onChange={(e) => cfg.updateKeyInput(e.target.value)}
                    disabled={cfg.saving}
                    className="w-full pl-9 pr-3 py-2 rounded-md border border-line bg-surface text-sm text-ink font-mono focus:border-accent focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {cfg.saveError && (
                <div role="alert" className="flex items-start gap-2 text-sm text-neg">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{cfg.saveError}</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button type="submit" disabled={cfg.saving} className={`${primaryBtn} flex items-center gap-2`}>
                  {cfg.saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {cfg.saving
                      ? 'Đang kiểm tra...'
                      : cfg.activated
                        ? 'Kích hoạt khóa mới'
                        : 'Kích hoạt khóa'}
                  </span>
                </button>
                {cfg.activated && (
                  <button
                    type="button"
                    onClick={cfg.cancelChangeKey}
                    disabled={cfg.saving}
                    className={secondaryBtn}
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>
          )}
        </ConfigCard>
      </div>
    </div>
  );
}

/** Cấu hình khóa Gemini dùng chung cho Trợ lý AI trong khu quản trị. Chỉ Master Admin. */
export function AiConfigView() {
  const { can } = useAuth();

  if (!can('ai.configure')) {
    return (
      <div role="alert" className="flex items-center gap-2 text-sm text-ink">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>Chỉ Master Admin cấu hình được Trợ lý AI.</span>
      </div>
    );
  }

  return <AiConfigBody />;
}
