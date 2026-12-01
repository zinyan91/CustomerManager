import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import type { BeautifulAccountRow, CardFeeMatrix, ChargeCodeRow, FeeSection } from '../../lib/serviceFees/types';
import { PL01_NOTES } from '../../lib/serviceFees/schedule2932Part1';

export function FeeSectionTable({ section }: { section: FeeSection }) {
  return (
    <div data-workspace-panel className="border-b border-line/70">
      <div className="px-4 py-3 bg-surface/60 border-b border-line/60 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">{section.title}</h2>
        <span className="text-[11px] text-ink-faint">{section.rows.length} mục</span>
      </div>
      <div className="overflow-x-auto">
        <table className="table-fintech">
          <thead>
            <tr>
              <th className="w-16 text-center">STT</th>
              <th className="text-left min-w-[260px]">{section.columns.itemLabel}</th>
              <th className="text-left min-w-[260px]">{section.columns.customerLabel}</th>
              {section.columns.staffLabel && (
                <th className="text-left min-w-[160px]">{section.columns.staffLabel}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {section.rows.map((row, idx) => (
              <tr key={`${section.id}-${idx}`}>
                <td className="text-center font-mono text-ink-muted align-top">{row.stt ?? ''}</td>
                <td className="align-top text-ink font-medium whitespace-normal">
                  <div>{row.item}</div>
                  {row.note && <div className="mt-1 text-[11px] text-ink-muted font-normal">{row.note}</div>}
                </td>
                <td className="align-top text-ink whitespace-normal">{row.customerFee}</td>
                {section.columns.staffLabel && (
                  <td className="align-top text-ink-muted whitespace-normal">{row.staffFee ?? '—'}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {section.notes && section.notes.length > 0 && (
        <div className="px-4 py-2.5 bg-surface/40 text-xs text-ink-muted space-y-1">
          {section.notes.map((n, idx) => <div key={idx}>{n}</div>)}
        </div>
      )}
    </div>
  );
}

export function BeautifulAccountTable({ rows }: { rows: readonly BeautifulAccountRow[] }) {
  return (
    <div data-workspace-panel className="border-b border-line/70">
      <div className="px-4 py-3 bg-surface/60 border-b border-line/60 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">Phụ lục 01 — Biểu phí dịch vụ Mở số tài khoản theo yêu cầu KHCN</h2>
        <span className="text-xs font-mono text-ink-muted">Đơn vị tính: triệu đồng</span>
      </div>
      <div className="overflow-x-auto">
        <table className="table-fintech">
          <thead>
            <tr>
              <th className="text-left">Độ dài TK</th>
              <th className="text-left">Ký tự đẹp</th>
              <th className="text-right">Thần tài / Lộc phát</th>
              <th className="text-right">Giống 6,7,8,9</th>
              <th className="text-right">Giống khác</th>
              <th className="text-right">Số sảnh</th>
              <th className="text-right">Số lặp</th>
              <th className="text-right">Tiến/lùi đôi</th>
              <th className="text-right">Soi gương</th>
              <th className="text-right">Tam/Tứ/Ngũ TT-LP</th>
              <th className="text-right">Tam/Tứ/Ngũ khác</th>
              <th className="text-right">Hỗn hợp</th>
              <th className="text-right">Ngày sinh</th>
              <th className="text-center">Khác</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={`${r.length}-${r.freeDigits}-${idx}`}>
                <td className="font-semibold text-ink">{r.length}</td>
                <td className="text-ink-muted">{r.freeDigits}</td>
                <td className="text-right font-mono">{r.thanTaiLocPhat}</td>
                <td className="text-right font-mono">{r.same6789}</td>
                <td className="text-right font-mono">{r.sameOthers}</td>
                <td className="text-right font-mono">{r.sanh}</td>
                <td className="text-right font-mono">{r.lap}</td>
                <td className="text-right font-mono">{r.tienLuiDoi}</td>
                <td className="text-right font-mono">{r.soiGuong}</td>
                <td className="text-right font-mono">{r.tamHoaThanTaiLocPhat}</td>
                <td className="text-right font-mono">{r.tamHoaKhac}</td>
                <td className="text-right font-mono">{r.honHop}</td>
                <td className="text-right font-mono">{r.ngaySinh}</td>
                <td className="text-center text-ink-muted">{r.khac}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-3 bg-surface/40 text-xs text-ink-muted space-y-1">
        {PL01_NOTES.map((note, idx) => <div key={idx}>{note}</div>)}
      </div>
    </div>
  );
}

export function CardFeeMatrixTable({ matrix }: { matrix: CardFeeMatrix }) {
  return (
    <div data-workspace-panel className="border-b border-line/70">
      <div className="px-4 py-3 bg-surface/60 border-b border-line/60 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">{matrix.title}</h2>
        <span className="text-xs text-ink-muted">{matrix.vatNote}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="table-fintech">
          <thead>
            <tr>
              <th className="w-16 text-center">STT</th>
              <th className="text-left min-w-[240px]">Danh mục phí</th>
              {matrix.cardNames.map((c) => <th key={c} className="text-left min-w-[140px]">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {matrix.rows.map((row, idx) => (
              <tr key={`${matrix.id}-${idx}`}>
                <td className="text-center font-mono text-ink-muted align-top">{row.stt}</td>
                <td className="font-medium text-ink whitespace-normal align-top">{row.label}</td>
                {row.values.map((v, vIdx) => (
                  <td key={vIdx} className="text-ink whitespace-normal align-top">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {matrix.notes && matrix.notes.length > 0 && (
        <div className="px-4 py-2.5 bg-surface/40 text-xs text-ink-muted space-y-1">
          {matrix.notes.map((n, idx) => <div key={idx}>{n}</div>)}
        </div>
      )}
    </div>
  );
}

export function ChargeCodeTable({ rows }: { rows: readonly ChargeCodeRow[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopied(value);
    setTimeout(() => setCopied((prev) => (prev === value ? null : prev)), 1500);
  };

  return (
    <div data-workspace-panel className="border-b border-line/70">
      <div className="px-4 py-3 bg-surface/60 border-b border-line/60 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">Phụ lục 09 — Bảng mã phí (Charge code) áp dụng cho KHCN</h2>
        <span className="text-[11px] text-ink-faint">{rows.length} mã phí</span>
      </div>
      <div className="overflow-x-auto">
        <table className="table-fintech">
          <thead>
            <tr>
              <th className="text-left">Nhóm</th>
              <th className="w-16 text-center">STT</th>
              <th className="text-left min-w-[220px]">Loại phí</th>
              <th className="text-left min-w-[260px]">Charge code</th>
              <th className="text-left min-w-[160px]">TK nhận phí (Pseudonym)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={`${r.chargeCode}-${idx}`}>
                <td className="text-xs text-ink-muted whitespace-normal">{r.group}</td>
                <td className="text-center font-mono text-ink-muted">{r.stt}</td>
                <td className="font-medium text-ink whitespace-normal">{r.name}</td>
                <td className="font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => handleCopy(r.chargeCode)}
                    className="inline-flex items-center gap-1.5 text-left text-accent hover:underline cursor-pointer"
                  >
                    <span>{r.chargeCode}</span>
                    {copied === r.chargeCode ? <Check className="w-3.5 h-3.5 text-pos shrink-0" /> : <Copy className="w-3 h-3 text-ink-faint shrink-0" />}
                  </button>
                </td>
                <td className="font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => handleCopy(r.accountPseudonym)}
                    className="inline-flex items-center gap-1.5 text-ink hover:text-accent cursor-pointer"
                  >
                    <span>{r.accountPseudonym}</span>
                    {copied === r.accountPseudonym ? <Check className="w-3.5 h-3.5 text-pos shrink-0" /> : <Copy className="w-3 h-3 text-ink-faint shrink-0" />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
