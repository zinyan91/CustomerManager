import {
  CASA_HOLD_MINIMUM, CASA_HOLD_RATIO, CASA_HOLD_TERM, hasCasaAlternative, participationConditions,
} from './rateParticipation';
import type {
  RateProgram, RateProgramTier, RateProgramPrepaymentFee,
  RateProgramFeeOption, RateProgramCondition, DepositChannel, DepositPayoutMode,
} from './rateQuote';
import { PAYOUT_MODE_LABELS, CHANNEL_LABELS } from './rateQuote';
import { SHEET_MARGIN_MM } from './htmlToPng';
import { depositTenorLabel } from './depositTenorLabel';

export const SHEET_PAGE_MARGIN = `${SHEET_MARGIN_MM.vertical}mm ${SHEET_MARGIN_MM.horizontal}mm`;

// Chừa 3mm so với vùng in để làm tròn của trình duyệt không đẩy chân trang sang trang 2.
export const SHEET_MIN_HEIGHT_MM = {
  portrait: 297 - SHEET_MARGIN_MM.vertical * 2 - 3,
  landscape: 210 - SHEET_MARGIN_MM.vertical * 2 - 3,
};

function isNum(v?: number | null): v is number {
  return v !== null && v !== undefined && !isNaN(v);
}

export function formatRateForCustomer(rate?: number | null): string {
  if (!isNum(rate)) return '—';
  const asPercent = rate * 100;
  const rounded = Number(asPercent.toFixed(2));
  return `${rounded.toString().replace('.', ',')}%`;
}

export function formatMoneyForCustomer(amount?: number | null): string {
  if (!isNum(amount)) return '—';
  if (amount >= 1_000_000_000_000) {
    const v = amount / 1_000_000_000_000;
    return `${Number(v.toFixed(2)).toString().replace('.', ',')} nghìn tỷ đồng`;
  }
  if (amount >= 1_000_000_000) {
    const v = amount / 1_000_000_000;
    return `${Number(v.toFixed(2)).toString().replace('.', ',')} tỷ đồng`;
  }
  return `${amount.toLocaleString('vi-VN')} đồng`;
}

export function formatDateForCustomer(iso?: string | Date | null): string {
  if (!iso) return '—';
  if (iso instanceof Date) return `${iso.getUTCDate()}/${iso.getUTCMonth() + 1}/${iso.getUTCFullYear()}`;
  const parts = iso.split('T')[0].split('-');
  if (parts.length !== 3) return iso;
  return `${parseInt(parts[2], 10)}/${parseInt(parts[1], 10)}/${parts[0]}`;
}

export function prepaymentYearLabel(fee: RateProgramPrepaymentFee): string {
  if (fee.YearTo === null || fee.YearTo === undefined) {
    return `Từ năm thứ ${fee.YearFrom}`;
  }
  if (fee.YearFrom === fee.YearTo) return `Năm ${fee.YearFrom}`;
  return `Năm ${fee.YearFrom} – ${fee.YearTo}`;
}

export function prepaymentFeeLabel(fee: RateProgramPrepaymentFee): string {
  if (!isNum(fee.FeeRatio)) return '—';
  if (fee.FeeRatio === 0) return 'Miễn phí';
  return formatRateForCustomer(fee.FeeRatio);
}

const KIND_FILE_BASE: Record<string, string> = {
  cho_vay_ngan_han: 'LS NGAN HAN',
  cho_vay_trung_dai_han: 'LS TDH',
  huy_dong: 'LS HUY DONG',
};

export function customerSegmentOf(program: Pick<RateProgram, 'TargetText' | 'Name'>): 'KHCN' | 'KHDN' {
  const text = `${program.TargetText || ''} ${program.Name || ''}`.toUpperCase();
  if (text.includes('KHDN') || text.includes('DOANH NGHIỆP')) return 'KHDN';
  return 'KHCN';
}

export function rateSheetFileBase(
  program: Pick<RateProgram, 'Kind' | 'TargetText' | 'Name'>
): string {
  const base = KIND_FILE_BASE[program.Kind] || 'LS';
  if (program.Kind === 'huy_dong') return base;
  return `${base} ${customerSegmentOf(program)}`;
}

export interface RateSheetBlocker {
  message: string;
}

export interface RateSheetInput {
  program: RateProgram;
  tiers: RateProgramTier[];
  prepaymentFees?: RateProgramPrepaymentFee[];
  feeOptions?: RateProgramFeeOption[];
  conditions?: RateProgramCondition[];
  bankName?: string;
  preparedBy?: string;
  channel?: DepositChannel | null;
  logoDataUri?: string | null;
  includeFees?: boolean;
  includeFtp?: boolean;
}

export function findRateSheetBlockers(input: RateSheetInput): RateSheetBlocker[] {
  const blockers: RateSheetBlocker[] = [];
  const { program, tiers } = input;

  if (!program.SourceVerified) {
    blockers.push({
      message: `Chương trình "${program.DocumentNumber}" chưa đối chiếu văn bản gốc — không được gửi cho khách hàng.`,
    });
  }

  const relevant = program.Kind === 'huy_dong'
    ? tiers.filter(t => t.Channel === 'ftp'
      ? input.includeFtp || input.channel === 'ftp'
      : Boolean(t.Channel && (!input.channel || t.Channel === input.channel)))
    : tiers;

  if (relevant.length === 0) {
    blockers.push({ message: 'Chương trình chưa có dòng lãi suất nào để in.' });
  }

  const missing = relevant.filter(t => !isNum(t.RateAnnual));
  if (missing.length > 0) {
    blockers.push({
      message: `Còn ${missing.length} gói chưa có lãi suất: ${missing.map(t => t.Label).join('; ')}.`,
    });
  }

  if (hasCasaAlternative(program, input.conditions)) {
    const { fee, casa } = participationConditions(input.conditions ?? []);
    if (!fee?.Content || !casa?.Content || relevant.some(t => !isNum(t.MinFeeRatio))) {
      blockers.push({ message: 'Thiếu điều kiện thu phí hoặc phong tỏa CASA.' });
    }
  }

  const missingFees = (input.prepaymentFees || []).filter(f => !isNum(f.FeeRatio));
  if (missingFees.length > 0) {
    blockers.push({
      message: `Phí trả nợ trước hạn còn thiếu số ở: ${missingFees.map(prepaymentYearLabel).join('; ')}.`,
    });
  }

  return blockers;
}

function esc(v?: string | null): string {
  if (!v) return '';
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Số văn bản cuối tên (vd "(3177/2026/TB-TGĐ)") không được ngắt dòng ở dấu gạch.
export function sheetTitleHtml(name?: string | null): string {
  const safe = esc(name);
  const m = safe.match(/^(.*?)\s*(\([^()]*\))$/);
  if (!m) return safe;
  return `${m[1]} <span class="nowrap">${m[2]}</span>`;
}

function lendingRateTable(input: RateSheetInput): string {
  const hasChoice = input.tiers.some(t => t.PackageCode);
  const spread = input.program.FloatingSpreadAnnual;
  const hasSpread = isNum(spread);

  const spreadCellText = hasSpread
    ? `${esc(input.program.FloatingBaseLabel || 'LSCS')} + biên độ tối thiểu ${formatRateForCustomer(spread)}`
    : '';

  const rows = input.tiers.map((t, i) => `
    <tr>
      ${hasChoice ? `<td class="mid strong">${esc(t.PackageCode || '—')}</td>` : ''}
      <td class="c1">${esc(t.Label)}</td>
      <td class="num rate">${formatRateForCustomer(t.RateAnnual)}</td>
      <td class="num">${t.MinTenorMonths ? `${t.MinTenorMonths} tháng` : '—'}</td>
      ${hasSpread && i === 0
        ? `<td class="mid spread" rowspan="${input.tiers.length}">${spreadCellText}</td>`
        : ''}
    </tr>`).join('');

  const resetNote = input.program.RateResetMonths
    ? `<p class="note">LSCV sau thời gian cố định áp dụng khi thời gian vay lớn hơn thời gian cố định,
       kỳ điều chỉnh ${input.program.RateResetMonths} tháng/lần.</p>`
    : '';

  return `
    <h2>Lãi suất cho vay (LSCV)</h2>
    <table>
      <thead>
        <tr>
          ${hasChoice ? '<th class="mid">Lựa chọn</th>' : ''}
          <th>Kỳ cố định LSCV</th>
          <th class="num">LSCV (%/năm)</th>
          <th class="num">TG vay tối thiểu</th>
          ${hasSpread ? '<th class="mid">LSCV sau thời gian cố định</th>' : ''}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${resetNote}`;
}

function participationTable(input: RateSheetInput): string {
  const { fee, casa, common } = participationConditions(input.conditions ?? []);
  const rows = input.tiers.map(t => `
    <tr>
      <td class="mid strong">${esc(t.PackageCode)}</td>
      <td>${esc(t.Label)}</td>
      <td class="num rate">${formatRateForCustomer(t.RateAnnual)}</td>
    </tr>`).join('');
  const fees = input.tiers.map(t => `
    <div class="fee-line"><span>${esc(t.PackageCode)}</span><strong>${formatRateForCustomer(t.MinFeeRatio)}</strong></div>`).join('');
  return `
    <h2>Lãi suất tối thiểu cố định suốt thời gian vay</h2>
    <table>
      <thead><tr><th class="mid">Gói</th><th>Thời gian nhận nợ</th><th class="num">Lãi suất (%/năm)</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    ${common.map(c => `<p><strong>${esc(c.Heading)}</strong> · ${esc(c.Content)}</p>`).join('')}
    <h2>Chọn một trong hai điều kiện</h2>
    <table class="alternatives">
      <thead><tr><th>Thu phí</th><th>Phong tỏa CASA</th></tr></thead>
      <tbody>
        <tr>
          <td>Doanh số phí tối thiểu trên số tiền giải ngân${fees}</td>
          <td><strong>${formatRateForCustomer(CASA_HOLD_RATIO)} số tiền giải ngân</strong>
            <p>Tối thiểu ${CASA_HOLD_MINIMUM / 1_000_000} triệu đồng</p>
            <p>${CASA_HOLD_TERM}</p>
          </td>
        </tr>
        <tr><td>${esc(fee?.Content)}</td><td>${esc(casa?.Content)}</td></tr>
      </tbody>
    </table>`;
}

function tierFeeTable(input: RateSheetInput): string {
  if (input.includeFees === false) return '';
  const rows = input.tiers.filter(t => isNum(t.MinFeeRatio));
  if (rows.length === 0) return '';

  const minAmount = input.program.MinFeeAmountVnd;
  const body = rows.map((t, i) => `
    <tr>
      <td class="mid strong">${esc(t.PackageCode || t.Label)}</td>
      <td class="num strong">${formatRateForCustomer(t.MinFeeRatio)}</td>
      ${isNum(minAmount) && i === 0
        ? `<td class="mid" rowspan="${rows.length}">${formatMoneyForCustomer(minAmount)}</td>`
        : ''}
    </tr>`).join('');

  return `
    <h2>Doanh thu phí dịch vụ tối thiểu</h2>
    <table>
      <thead>
        <tr>
          <th class="mid">Lựa chọn</th>
          <th class="num">Doanh thu phí tối thiểu</th>
          ${isNum(minAmount) ? '<th class="mid">Số tiền tối thiểu</th>' : ''}
        </tr>
      </thead>
      <tbody>${body}</tbody>
    </table>`;
}

export interface DepositMatrix {
  tenors: number[];
  payoutModes: DepositPayoutMode[];
  rows: { balanceTier: string; cells: (number | null)[] }[];
}

const PAYOUT_ORDER: DepositPayoutMode[] = ['cuoi_ky', 'hang_thang', 'hang_quy', 'tra_truoc'];

export function buildDepositMatrix(
  tiers: RateProgramTier[],
  channel: DepositChannel
): DepositMatrix {
  const rows = tiers.filter(t => t.Channel === channel);

  const tenors: number[] = [];
  for (const t of rows) {
    if (isNum(t.TenorMonths) && !tenors.includes(t.TenorMonths)) tenors.push(t.TenorMonths);
  }
  tenors.sort((a, b) => a - b);

  const payoutModes = PAYOUT_ORDER.filter(m => rows.some(t => t.PayoutMode === m));

  const balanceTiers: string[] = [];
  for (const t of rows) {
    const key = t.BalanceTierLabel || '';
    if (!balanceTiers.includes(key)) balanceTiers.push(key);
  }

  return {
    tenors,
    payoutModes,
    rows: balanceTiers.map(balanceTier => ({
      balanceTier,
      cells: tenors.flatMap(tenor =>
        payoutModes.map(mode => {
          const hit = rows.find(t =>
            (t.BalanceTierLabel || '') === balanceTier
            && t.TenorMonths === tenor
            && t.PayoutMode === mode
          );
          return hit && isNum(hit.RateAnnual) ? hit.RateAnnual : null;
        })
      ),
    })),
  };
}

const KENH_GUI_KHACH: DepositChannel[] = ['quay', 'online'];

function depositRateTable(input: RateSheetInput): string {
  const channels: DepositChannel[] = input.channel
    ? (KENH_GUI_KHACH.includes(input.channel) ? [input.channel] : [])
    : KENH_GUI_KHACH;

  return channels.map(ch => {
    const rows = input.tiers.filter(t => t.Channel === ch);
    if (rows.length === 0) return '';

    const hasTier = rows.some(t => t.BalanceTierLabel);
    const hasPayout = rows.some(t => t.PayoutMode);

    if (!hasTier || !hasPayout) {
      const body = rows.map(t => `
        <tr>
          <td class="c1">${t.TenorMonths ? `Kỳ hạn ${t.TenorMonths} tháng` : esc(t.Label)}</td>
          <td class="num strong">${formatRateForCustomer(t.RateAnnual)}</td>
        </tr>`).join('');
      return `
        <h2>Lãi suất tiền gửi — ${esc(CHANNEL_LABELS[ch])}</h2>
        <table>
          <thead><tr><th>Kỳ hạn</th><th class="num">Lãi suất (%/năm)</th></tr></thead>
          <tbody>${body}</tbody>
        </table>`;
    }

    const m = buildDepositMatrix(input.tiers, ch);
    const dayRanges = m.tenors
      .map(months => depositTenorLabel(months, input.program.DocumentNumber, ch))
      .filter(label => label.includes('ngày'));
    const groupHead = m.tenors
      .map(t => `<th class="mid" colspan="${m.payoutModes.length}">Kỳ hạn ${String(t).padStart(2, '0')} tháng</th>`)
      .join('');
    const modeHead = m.tenors
      .map(() => m.payoutModes.map(mo => `<th class="mid">${esc(PAYOUT_MODE_LABELS[mo])}</th>`).join(''))
      .join('');
    const body = m.rows.map(r => `
      <tr>
        <td class="c1 nowrap">${esc(r.balanceTier) || '—'}</td>
        ${r.cells.map(c => `<td class="num strong">${c === null ? '—' : formatRateForCustomer(c)}</td>`).join('')}
      </tr>`).join('');

    return `
      <h2>Lãi suất tiền gửi — ${esc(CHANNEL_LABELS[ch])}</h2>
      <table>
        <thead>
          <tr><th rowspan="2" class="mid">Điều kiện áp dụng</th>${groupHead}</tr>
          <tr>${modeHead}</tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
      ${dayRanges.length ? `<p class="note">Kỳ hạn Tuần lễ vàng tại quầy · ${dayRanges.join(', ')}</p>` : ''}`;
  }).join('');
}

function ftpRateTable(input: RateSheetInput): string {
  if (!input.includeFtp) return '';
  if (input.program.Kind !== 'huy_dong') return '';

  const rows = input.tiers.filter(t => t.Channel === 'ftp');
  const groups = [...new Set(rows.map(t => t.BalanceTierLabel?.trim() ?? ''))];
  return groups.map(label => ftpGroup(rows.filter(t => (t.BalanceTierLabel?.trim() ?? '') === label), label)).join('');
}

function ftpGroup(tiers: RateProgramTier[], label: string): string {
  const m = buildDepositMatrixByTenor(tiers, 'ftp');
  if (m.tenors.length === 0 || m.payoutModes.length === 0) return '';

  const head = m.payoutModes
    .map(mo => `<th class="num">${esc(PAYOUT_MODE_LABELS[mo])}</th>`)
    .join('');
  const body = m.tenors.map((t, i) => `
    <tr>
      <td class="c1">Kỳ hạn ${String(t).padStart(2, '0')} tháng</td>
      ${m.rows[i].map(c => `<td class="num strong">${c === null ? '—' : formatRateForCustomer(c)}</td>`).join('')}
    </tr>`).join('');

  return `
    <h2>FTP mua (VOF) chương trình${label ? ' — ' + esc(label) : ''}</h2>
    <table>
      <thead><tr><th>Kỳ hạn</th>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table>`;
}

interface FtpMatrix {
  tenors: number[];
  payoutModes: DepositPayoutMode[];
  rows: (number | null)[][];
}

function buildDepositMatrixByTenor(
  tiers: RateProgramTier[],
  channel: DepositChannel
): FtpMatrix {
  const rows = tiers.filter(t => t.Channel === channel);

  const tenors: number[] = [];
  for (const t of rows) {
    if (isNum(t.TenorMonths) && !tenors.includes(t.TenorMonths)) tenors.push(t.TenorMonths);
  }
  tenors.sort((a, b) => a - b);

  const payoutModes = PAYOUT_ORDER.filter(m => rows.some(t => t.PayoutMode === m));

  return {
    tenors,
    payoutModes,
    rows: tenors.map(tenor => payoutModes.map(mode => {
      const hit = rows.find(t => t.TenorMonths === tenor && t.PayoutMode === mode);
      return hit && isNum(hit.RateAnnual) ? hit.RateAnnual : null;
    })),
  };
}

function conditionsBlock(input: RateSheetInput): string {
  const conditions = input.conditions || [];
  if (conditions.length === 0) return '';
  const items = conditions.map(c => `
    <li>${c.Heading ? `<strong>${esc(c.Heading)}:</strong> ` : ''}${esc(c.Content)}</li>`).join('');
  return `<h2>Điều kiện áp dụng</h2><ul>${items}</ul>`;
}

export function pivotFeeOptions(options: RateProgramFeeOption[]): {
  optionLabels: string[];
  groups: { group: string; cells: (RateProgramFeeOption | null)[] }[];
} {
  const optionLabels: string[] = [];
  const groupNames: string[] = [];

  for (const o of options) {
    if (!optionLabels.includes(o.OptionLabel)) optionLabels.push(o.OptionLabel);
    if (!groupNames.includes(o.PackageGroup)) groupNames.push(o.PackageGroup);
  }

  const groups = groupNames.map(group => ({
    group,
    cells: optionLabels.map(label =>
      options.find(o => o.PackageGroup === group && o.OptionLabel === label) ?? null
    ),
  }));

  return { optionLabels, groups };
}

function feeOptionsBlock(input: RateSheetInput): string {
  if (input.includeFees === false) return '';
  const options = input.feeOptions || [];
  if (options.length === 0) return '';

  const { optionLabels, groups } = pivotFeeOptions(options);

  const head = optionLabels.map(l => `<th class="mid">${esc(l)}</th>`).join('');
  const body = groups.map(g => `
    <tr>
      <td class="c1">${esc(g.group)}</td>
      ${g.cells.map(c => c === null
        ? '<td class="mid">—</td>'
        : `<td>
             <div class="feebig">${formatRateForCustomer(c.MinFeeRatio)}</div>
             <div class="small">dư nợ giải ngân lần này${c.Note ? `. ${esc(c.Note)}` : ''}</div>
           </td>`).join('')}
    </tr>`).join('');

  return `
    <h2>Phí dịch vụ — khách hàng chọn 1 trong 2 phương án</h2>
    <table>
      <thead><tr><th>Lựa chọn</th>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table>`;
}

function prepaymentBlock(input: RateSheetInput): string {
  const fees = input.prepaymentFees || [];
  if (fees.length === 0) return '';

  if (hasCasaAlternative(input.program, input.conditions) && fees.length === 1 && fees[0].FeeRatio === 0) {
    return '<h2>Phí trả nợ trước hạn</h2><p>Miễn phí</p>';
  }

  const notes = fees
    .filter(f => f.Note)
    .map(f => `<p>${esc(f.Note)}</p>`)
    .join('');

  const byLoanType = fees.filter(f => f.AppliesTo);
  if (byLoanType.length > 0) {
    const body = byLoanType.map(f => `
      <tr>
        <td class="c1">${esc(f.AppliesTo)}</td>
        <td class="num strong">${esc(prepaymentFeeLabel(f))}</td>
      </tr>`).join('');
    return `
      <h2>Phí trả nợ trước hạn</h2>
      <table>
        <thead><tr><th>Loại khoản vay</th><th class="num">Mức phí</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
      ${notes}`;
  }

  const head = fees.map(f => `<th class="num">${esc(prepaymentYearLabel(f))}</th>`).join('');
  const body = fees.map(f => `<td class="num strong">${esc(prepaymentFeeLabel(f))}</td>`).join('');
  return `
    <h2>Phí trả nợ trước hạn</h2>
    <table>
      <thead><tr><th>Thời điểm</th>${head}</tr></thead>
      <tbody><tr><td class="c1">Mức phí</td>${body}</tr></tbody>
    </table>
    ${notes}`;
}

export interface RateSheetParts {
  fileBase: string;
  styles: string;
  bodyHtml: string;
  landscape: boolean;
}

export function buildRateSheetParts(input: RateSheetInput): RateSheetParts {
  const { program } = input;
  const bankName = input.bankName || 'VIETBANK';
  const isDeposit = program.Kind === 'huy_dong';

  const hasChoice = hasCasaAlternative(program, input.conditions);
  const body = isDeposit
    ? depositRateTable(input) + ftpRateTable(input)
    : hasChoice ? participationTable(input) : lendingRateTable(input);

  const pageMinHeight = isDeposit ? SHEET_MIN_HEIGHT_MM.landscape : SHEET_MIN_HEIGHT_MM.portrait;

  const styles = `
  @page { size: A4 ${isDeposit ? 'landscape' : 'portrait'}; margin: ${SHEET_PAGE_MARGIN}; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body, .rate-sheet-root {
    font-family: Arial, Helvetica, sans-serif;
    color: #111827; margin: 0; padding: 0; font-size: 10.5pt; line-height: 1.4;
  }
  .sheet { display: flex; flex-direction: column; min-height: ${pageMinHeight}mm; }
  .sheet main { flex: 1 0 auto; }
  header { padding-bottom: 10px; border-bottom: 2px solid #0d3f8a; }
  .accent { width: 72px; height: 4px; margin-top: -3px; background: #f2a900; }
  .logo { height: 36px; width: auto; display: block; margin-bottom: 10px; }
  .bank { font-size: 11pt; font-weight: 700; color: #0d3f8a; margin-bottom: 6px; }
  h1 {
    font-size: 15pt; line-height: 1.3; margin: 0; font-weight: 700;
    color: #0d3f8a; text-transform: uppercase;
  }
  h2 {
    display: flex; align-items: center; gap: 8px;
    font-size: 11pt; color: #0d3f8a; font-weight: 700; margin: 16px 0 6px;
  }
  h2::after { content: ""; flex: 1; height: 1px; background: #d5deea; }
  p { margin: 3px 0; }
  .alternatives { table-layout: fixed; }
  .alternatives th { font-size: 11pt; text-align: center; }
  .alternatives td { vertical-align: top; }
  .alternatives strong { font-size: 11pt; color: #0d3f8a; }
  .fee-line { display: flex; justify-content: space-between; }
  .scope p { color: #374151; }
  table {
    width: 100%; border-collapse: collapse; page-break-inside: avoid;
    border-top: 2px solid #0d3f8a;
  }
  th, td { border: 1px solid #d5deea; padding: 6px 9px; vertical-align: middle; }
  th {
    background: #eaf1fa; color: #0d3f8a; font-size: 9pt; font-weight: 700;
    text-align: left; line-height: 1.3;
  }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .mid { text-align: center; }
  .nowrap { white-space: nowrap; }
  .c1 { font-weight: 600; }
  .strong { font-weight: 700; color: #0d3f8a; }
  td.rate { font-size: 14pt; font-weight: 700; color: #0d3f8a; padding-top: 4px; padding-bottom: 4px; }
  .spread { font-weight: 700; color: #0d3f8a; background: #f6f9fd; }
  .feebig { font-size: 12pt; font-weight: 700; color: #0d3f8a; }
  .small { font-size: 8.5pt; color: #4b5563; }
  .note { font-size: 9pt; color: #4b5563; margin-top: 5px; }
  ul { margin: 2px 0 0; padding-left: 18px; }
  li { margin-bottom: 4px; }
  li::marker { color: #0d3f8a; }
  footer {
    margin-top: 18px; padding-top: 6px; border-top: 1px solid #d5deea;
    font-size: 9pt; color: #374151; page-break-inside: avoid;
  }
  footer strong { color: #111827; }
`;

  const bodyHtml = `
  <div class="sheet">
  <header>
    ${input.logoDataUri
      ? `<img class="logo" src="${esc(input.logoDataUri)}" alt="${esc(bankName)}" />`
      : `<div class="bank">${esc(bankName)}</div>`}
    <h1>${sheetTitleHtml(program.Name)}</h1>
    <div>Áp dụng từ ${esc(formatDateForCustomer(program.EffectiveFrom))}${program.EffectiveTo
      ? ` đến ${esc(formatDateForCustomer(program.EffectiveTo))}` : ''}</div>
  </header>
  <div class="accent"></div>

  <main>
  ${isDeposit && program.ScopeText
    ? `<section class="scope"><h2>Phạm vi áp dụng</h2><p>${esc(program.ScopeText)}</p></section>`
    : ''}

  ${body}
  ${isDeposit || hasChoice ? '' : tierFeeTable(input)}
  ${feeOptionsBlock(input)}
  ${prepaymentBlock(input)}
  ${hasChoice ? '' : conditionsBlock(input)}
  </main>

  ${input.preparedBy
    ? `<footer><strong>Nhân viên tư vấn:</strong> ${esc(input.preparedBy)}</footer>`
    : ''}
  </div>
`;

  return { fileBase: rateSheetFileBase(program), styles, bodyHtml, landscape: isDeposit };
}

export function buildRateSheetHtml(input: RateSheetInput): string {
  const { fileBase, styles, bodyHtml } = buildRateSheetParts(input);

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${esc(fileBase)}</title>
<style>${styles}</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}
