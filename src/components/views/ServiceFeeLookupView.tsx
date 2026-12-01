import { useMemo, useState } from 'react';
import { Receipt, Search } from 'lucide-react';
import type { FeeAppendixId } from '../../lib/serviceFees/types';
import {
  GENERAL_PRINCIPLES,
  PL01_BEAUTIFUL_ACCOUNTS,
  PL02_SECTIONS,
  PL03_SECTIONS,
  PL04_SECTIONS,
  SERVICE_FEE_SOURCE,
  SMS_CHANGE_HIGHLIGHT,
} from '../../lib/serviceFees/schedule2932Part1';
import { PL05_SECTIONS, PL06_SECTIONS, PL07_CARD_TABLES, PL08_SECTIONS } from '../../lib/serviceFees/schedule2932Part2';
import { PL09_CHARGE_CODES } from '../../lib/serviceFees/chargeCodes2932';
import { calculateSmsBankingFee, filterChargeCodes, filterFeeSections, normalizeSearchText } from '../../lib/serviceFees/search';
import { BeautifulAccountTable, CardFeeMatrixTable, ChargeCodeTable, FeeSectionTable } from '../serviceFees/ServiceFeeTables';

const TABS: readonly { id: FeeAppendixId; label: string }[] = [
  { id: 'overview', label: 'Điểm mới & Nguyên tắc' },
  { id: 'pl01', label: 'PL01 Số đẹp' },
  { id: 'pl02', label: 'PL02 TK & Ngân quỹ' },
  { id: 'pl03', label: 'PL03 TTQT' },
  { id: 'pl04', label: 'PL04 NH điện tử' },
  { id: 'pl05', label: 'PL05 Tín dụng' },
  { id: 'pl06', label: 'PL06 Bảo lãnh' },
  { id: 'pl07', label: 'PL07 Thẻ' },
  { id: 'pl08', label: 'PL08 Dịch vụ khác' },
  { id: 'pl09', label: 'PL09 Mã phí' },
];

export function ServiceFeeLookupView() {
  const [activeTab, setActiveTab] = useState<FeeAppendixId>('overview');
  const [query, setQuery] = useState('');
  const [smsCountInput, setSmsCountInput] = useState('25');

  const trimmedQuery = query.trim();
  const normalizedQuery = useMemo(() => normalizeSearchText(trimmedQuery), [trimmedQuery]);

  const smsEstimate = useMemo(() => calculateSmsBankingFee(Number(smsCountInput)), [smsCountInput]);

  const pl02Filtered = useMemo(() => filterFeeSections(PL02_SECTIONS, trimmedQuery), [trimmedQuery]);
  const pl03Filtered = useMemo(() => filterFeeSections(PL03_SECTIONS, trimmedQuery), [trimmedQuery]);
  const pl04Filtered = useMemo(() => filterFeeSections(PL04_SECTIONS, trimmedQuery), [trimmedQuery]);
  const pl05Filtered = useMemo(() => filterFeeSections(PL05_SECTIONS, trimmedQuery), [trimmedQuery]);
  const pl06Filtered = useMemo(() => filterFeeSections(PL06_SECTIONS, trimmedQuery), [trimmedQuery]);
  const pl08Filtered = useMemo(() => filterFeeSections(PL08_SECTIONS, trimmedQuery), [trimmedQuery]);
  const pl09Filtered = useMemo(() => filterChargeCodes(PL09_CHARGE_CODES, trimmedQuery), [trimmedQuery]);

  const pl01Matches = useMemo(() => {
    if (!normalizedQuery) return PL01_BEAUTIFUL_ACCOUNTS;
    return PL01_BEAUTIFUL_ACCOUNTS.filter((r) =>
      normalizeSearchText(`${r.length} ${r.freeDigits} số đẹp vip ngày sinh thần tài lộc phát tam hoa`).includes(normalizedQuery),
    );
  }, [normalizedQuery]);

  const pl07Filtered = useMemo(() => {
    if (!normalizedQuery) return PL07_CARD_TABLES;
    return PL07_CARD_TABLES
      .map((m) => ({
        ...m,
        rows: m.rows.filter((r) => normalizeSearchText(`${m.title} ${r.label} ${r.values.join(' ')}`).includes(normalizedQuery)),
      }))
      .filter((m) => m.rows.length > 0);
  }, [normalizedQuery]);

  const smsCalculatorBar = (
    <div data-workspace-panel className="p-4 bg-surface/70 border-b border-line/70 flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-0.5 text-xs">
        <div className="font-bold text-ink">Tính thử phí SMS Banking theo QĐ 2932 (chưa VAT)</div>
        <div className="text-ink-muted">≤ 20 SMS: 15.000đ · &gt; 20 SMS: 15.000đ + 800đ/tin vượt · Trần tối đa: 200.000đ/tháng</div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2 text-ink-muted">
          Số SMS/tháng
          <input
            type="number"
            min={0}
            value={smsCountInput}
            onChange={(e) => setSmsCountInput(e.target.value)}
            className="w-24 px-2.5 py-1.5 rounded-[var(--r-control)] border border-line bg-panel font-mono text-ink"
          />
        </label>
        <div className="font-mono font-bold text-ink">
          Phí phải thu: <span className="text-accent">{smsEstimate.billedFee.toLocaleString('vi-VN')} VND</span>
          {smsEstimate.capped && (
            <span className="ml-2 text-[11px] font-normal text-warn">(Tính ra {smsEstimate.rawFee.toLocaleString('vi-VN')}đ, chạm trần 200.000đ)</span>
          )}
        </div>
      </div>
    </div>
  );

  const isGlobalSearch = Boolean(trimmedQuery);

  return (
    <div data-workspace-page className="w-full font-app">
      <div data-workspace-panel className="px-4 sm:px-6 py-4 bg-panel border-b border-line/70 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-[var(--r-control)] bg-accent-soft text-accent">
              <Receipt className="w-4 h-4" />
            </span>
            <h1 className="text-base sm:text-lg font-bold text-ink">Biểu phí dịch vụ KHCN</h1>
          </div>
          <div className="text-xs text-ink-muted">
            QĐ <strong className="text-ink">{SERVICE_FEE_SOURCE.decision}</strong> ({SERVICE_FEE_SOURCE.issuedDate}) · Hiệu lực <strong className="text-ink">{SERVICE_FEE_SOURCE.effectiveFrom}</strong> · Thay thế {SERVICE_FEE_SOURCE.replaces}
          </div>
        </div>

        <div className="workspace-toolbar p-2 rounded-[var(--r-control)] flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-ink-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên dịch vụ, mức phí, mã Charge code (CN-STD...), số tài khoản..."
              className="w-full pl-8 pr-3 py-1.5 rounded-[var(--r-control)] border border-line bg-panel text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
          {isGlobalSearch && (
            <span className="text-xs text-ink-muted">Đang lọc trên toàn bộ 9 Phụ lục</span>
          )}
        </div>

        {!isGlobalSearch && (
          <div className="flex flex-wrap gap-1.5 pt-1" role="tablist" aria-label="Phụ lục biểu phí">
            {TABS.map((t) => {
              const selected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-[var(--r-control)] text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-accent text-accent-ink'
                      : 'bg-surface border border-line/70 text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!isGlobalSearch && activeTab === 'overview' && (
        <div>
          <div data-workspace-panel className="p-4 sm:p-6 border-b border-line/70 space-y-3">
            <h2 className="text-sm font-bold text-ink">{SMS_CHANGE_HIGHLIGHT.title}</h2>
            <div className="overflow-x-auto">
              <table className="table-fintech">
                <thead>
                  <tr>
                    <th className="text-left">Phụ lục & Nội dung</th>
                    <th className="text-left min-w-[200px]">Biểu phí cũ (QĐ 2760/2026)</th>
                    <th className="text-left min-w-[340px]">Biểu phí mới (QĐ 2932/2026)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="align-top font-semibold text-ink whitespace-normal">
                      <div>{SMS_CHANGE_HIGHLIGHT.appendix}</div>
                      <div className="mt-1 font-normal text-ink-muted">{SMS_CHANGE_HIGHLIGHT.item}</div>
                    </td>
                    <td className="align-top font-mono text-ink-muted whitespace-normal">{SMS_CHANGE_HIGHLIGHT.oldFee}</td>
                    <td className="align-top text-ink whitespace-normal space-y-1">
                      {SMS_CHANGE_HIGHLIGHT.newRules.map((line, i) => <div key={i}>• {line}</div>)}
                      <div className="pt-1 text-accent font-medium">{SMS_CHANGE_HIGHLIGHT.example}</div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {smsCalculatorBar}

          <div className="p-4 sm:p-6 space-y-4">
            {GENERAL_PRINCIPLES.map((grp) => (
              <div key={grp.title} className="space-y-1.5">
                <h3 className="text-sm font-bold text-ink">{grp.title}</h3>
                <ul className="space-y-1 text-xs text-ink-muted pl-4 list-disc">
                  {grp.bullets.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {(isGlobalSearch ? pl01Matches.length > 0 : activeTab === 'pl01') && (
        <BeautifulAccountTable rows={pl01Matches} />
      )}

      {(isGlobalSearch ? pl02Filtered.length > 0 : activeTab === 'pl02') &&
        pl02Filtered.map((sec) => <FeeSectionTable key={sec.id} section={sec} />)}

      {(isGlobalSearch ? pl03Filtered.length > 0 : activeTab === 'pl03') &&
        pl03Filtered.map((sec) => <FeeSectionTable key={sec.id} section={sec} />)}

      {(isGlobalSearch ? pl04Filtered.length > 0 : activeTab === 'pl04') && (
        <>
          {!isGlobalSearch && smsCalculatorBar}
          {pl04Filtered.map((sec) => <FeeSectionTable key={sec.id} section={sec} />)}
        </>
      )}

      {(isGlobalSearch ? pl05Filtered.length > 0 : activeTab === 'pl05') &&
        pl05Filtered.map((sec) => <FeeSectionTable key={sec.id} section={sec} />)}

      {(isGlobalSearch ? pl06Filtered.length > 0 : activeTab === 'pl06') &&
        pl06Filtered.map((sec) => <FeeSectionTable key={sec.id} section={sec} />)}

      {(isGlobalSearch ? pl07Filtered.length > 0 : activeTab === 'pl07') &&
        pl07Filtered.map((m) => <CardFeeMatrixTable key={m.id} matrix={m} />)}

      {(isGlobalSearch ? pl08Filtered.length > 0 : activeTab === 'pl08') &&
        pl08Filtered.map((sec) => <FeeSectionTable key={sec.id} section={sec} />)}

      {(isGlobalSearch ? pl09Filtered.length > 0 : activeTab === 'pl09') && (
        <ChargeCodeTable rows={pl09Filtered} />
      )}

      {isGlobalSearch &&
        pl01Matches.length === 0 &&
        pl02Filtered.length === 0 &&
        pl03Filtered.length === 0 &&
        pl04Filtered.length === 0 &&
        pl05Filtered.length === 0 &&
        pl06Filtered.length === 0 &&
        pl07Filtered.length === 0 &&
        pl08Filtered.length === 0 &&
        pl09Filtered.length === 0 && (
          <div className="p-8 text-center text-xs text-ink-muted">
            Không tìm thấy nội dung nào khớp với "{trimmedQuery}" trong Biểu phí QĐ 2932/2026.
          </div>
        )}
    </div>
  );
}
