import type { RateProgram, RateProgramKind } from './rateQuote';

/** Cách hiển thị và nhập một ô. `percent` lưu dạng thập phân (0,0845), nhập và hiện dạng 8,45. */
export type DraftFieldKind = 'percent' | 'int' | 'money' | 'text' | 'longtext' | 'date' | 'choice';

export interface DraftField {
  key: string;
  label: string;
  kind: DraftFieldKind;
  /** Giá trị cho phép, với `choice`. */
  options?: readonly { value: string; label: string }[];
  required?: boolean;
}

export type DraftSectionId = 'loanTiers' | 'depositTiers' | 'prepaymentFees' | 'feeOptions' | 'conditions' | 'authorities';

export interface DraftSection {
  id: DraftSectionId;
  table: string;
  label: string;
  kinds: readonly RateProgramKind[];
  keyFields: readonly string[];
  hasSortOrder: boolean;
  orderBy: readonly string[];
  fields: readonly DraftField[];
}

const LOAN: readonly RateProgramKind[] = ['cho_vay_ngan_han', 'cho_vay_trung_dai_han'];
const DEPOSIT: readonly RateProgramKind[] = ['huy_dong'];

export const DEPOSIT_CHANNELS = [
  { value: 'quay', label: 'Tại quầy' },
  { value: 'online', label: 'Online' },
  { value: 'ftp', label: 'FTP' },
] as const;

export const DEPOSIT_PAYOUTS = [
  { value: 'cuoi_ky', label: 'Cuối kỳ' },
  { value: 'hang_thang', label: 'Hàng tháng' },
  { value: 'hang_quy', label: 'Hàng quý' },
  { value: 'tra_truoc', label: 'Trả trước' },
] as const;

export const DRAFT_SECTIONS: readonly DraftSection[] = [
  {
    id: 'loanTiers', table: 'RateProgramTiers', label: 'Bảng lãi suất cho vay', kinds: LOAN,
    keyFields: ['PackageCode', 'Label'],
    hasSortOrder: true, orderBy: ['SortOrder', 'Id'],
    fields: [
      { key: 'PackageCode', label: 'Mã gói', kind: 'text' },
      { key: 'Label', label: 'Gói / thời gian cố định', kind: 'text', required: true },
      { key: 'FixedMonths', label: 'Cố định (tháng)', kind: 'int' },
      { key: 'MinTenorMonths', label: 'Kỳ hạn vay tối thiểu (tháng)', kind: 'int' },
      { key: 'MinFeeRatio', label: 'Phí tối thiểu (%)', kind: 'percent' },
      { key: 'RateAnnual', label: 'Lãi suất (%/năm)', kind: 'percent' },
      { key: 'Note', label: 'Ghi chú', kind: 'text' },
    ],
  },
  {
    id: 'depositTiers', table: 'RateProgramTiers', label: 'Bảng lãi suất tiền gửi', kinds: DEPOSIT,
    keyFields: ['Channel', 'BalanceTierLabel', 'PayoutMode', 'TenorMonths', 'Label'],
    hasSortOrder: true, orderBy: ['SortOrder', 'Id'],
    fields: [
      { key: 'Label', label: 'Kỳ hạn', kind: 'text', required: true },
      { key: 'TenorMonths', label: 'Số tháng', kind: 'int' },
      { key: 'Channel', label: 'Kênh', kind: 'choice', options: DEPOSIT_CHANNELS },
      { key: 'BalanceTierLabel', label: 'Mức số dư', kind: 'text' },
      { key: 'PayoutMode', label: 'Lĩnh lãi', kind: 'choice', options: DEPOSIT_PAYOUTS },
      { key: 'RateAnnual', label: 'Lãi suất (%/năm)', kind: 'percent' },
      { key: 'Note', label: 'Ghi chú', kind: 'text' },
    ],
  },
  {
    id: 'prepaymentFees', table: 'RateProgramPrepaymentFees', label: 'Phí trả nợ trước hạn', kinds: LOAN,
    keyFields: ['AppliesTo', 'YearFrom'],
    hasSortOrder: false, orderBy: ['AppliesTo', 'YearFrom', 'Id'],
    fields: [
      { key: 'AppliesTo', label: 'Áp dụng cho', kind: 'text' },
      { key: 'YearFrom', label: 'Từ năm', kind: 'int', required: true },
      { key: 'YearTo', label: 'Đến năm', kind: 'int' },
      { key: 'FeeRatio', label: 'Phí (%)', kind: 'percent' },
      { key: 'Note', label: 'Ghi chú', kind: 'text' },
    ],
  },
  {
    id: 'feeOptions', table: 'RateProgramFeeOptions', label: 'Phương án phí', kinds: LOAN,
    keyFields: ['PackageGroup', 'OptionLabel'],
    hasSortOrder: true, orderBy: ['SortOrder', 'Id'],
    fields: [
      { key: 'PackageGroup', label: 'Nhóm gói', kind: 'text', required: true },
      { key: 'OptionLabel', label: 'Phương án', kind: 'text', required: true },
      { key: 'MinFeeRatio', label: 'Phí tối thiểu (%)', kind: 'percent' },
      { key: 'CounterFeeRatio', label: 'Phí tại quầy / số đẹp (%)', kind: 'percent' },
      { key: 'Note', label: 'Ghi chú', kind: 'text' },
    ],
  },
  {
    id: 'authorities', table: 'DepositRateAuthorities', label: 'Thẩm quyền điều chỉnh lãi suất', kinds: DEPOSIT,
    keyFields: ['TenorLabel', 'AuthorityLevel'],
    hasSortOrder: true, orderBy: ['SortOrder', 'Id'],
    fields: [
      { key: 'TenorLabel', label: 'Kỳ hạn', kind: 'text', required: true },
      { key: 'AuthorityLevel', label: 'Cấp thẩm quyền', kind: 'text', required: true },
      { key: 'CurrentRate', label: 'Lãi suất hiện hành (%)', kind: 'percent' },
      { key: 'AdjustedRate', label: 'Lãi suất điều chỉnh tối đa (%)', kind: 'percent' },
    ],
  },
  {
    id: 'conditions', table: 'RateProgramConditions', label: 'Điều kiện áp dụng', kinds: [...LOAN, ...DEPOSIT],
    keyFields: ['Heading'],
    hasSortOrder: true, orderBy: ['SortOrder', 'Id'],
    fields: [
      { key: 'Heading', label: 'Mục', kind: 'text' },
      { key: 'Content', label: 'Nội dung', kind: 'longtext', required: true },
    ],
  },
];

/** Các trường chung của chương trình nhập được trên màn hình và từ công văn. */
export const PROGRAM_FIELDS: readonly DraftField[] = [
  { key: 'DocumentNumber', label: 'Số văn bản', kind: 'text', required: true },
  { key: 'Name', label: 'Tên chương trình', kind: 'text', required: true },
  { key: 'DocumentDate', label: 'Ngày văn bản', kind: 'date' },
  { key: 'EffectiveFrom', label: 'Hiệu lực từ', kind: 'date', required: true },
  { key: 'EffectiveTo', label: 'Hiệu lực đến', kind: 'date' },
  { key: 'QuotaVnd', label: 'Hạn mức chương trình (đồng)', kind: 'money' },
  { key: 'FloatingBaseLabel', label: 'Lãi suất cơ sở sau thời gian cố định', kind: 'text' },
  { key: 'FloatingSpreadAnnual', label: 'Biên độ tối thiểu (%/năm)', kind: 'percent' },
  { key: 'RateResetMonths', label: 'Điều chỉnh lãi suất mỗi (tháng)', kind: 'int' },
  { key: 'MinFeeAmountVnd', label: 'Phí tối thiểu (đồng)', kind: 'money' },
  { key: 'ScopeText', label: 'Phạm vi áp dụng', kind: 'longtext' },
  { key: 'TargetText', label: 'Đối tượng khách hàng', kind: 'longtext' },
  { key: 'Note', label: 'Ghi chú', kind: 'longtext' },
];

export type DraftRow = Record<string, unknown>;

/** Toàn bộ số liệu của một chương trình: thông tin chung và các bảng con theo phần. */
export interface RateProgramData {
  program: Partial<RateProgram> & Record<string, unknown>;
  sections: Partial<Record<DraftSectionId, DraftRow[]>>;
}

export const sectionsFor = (kind: RateProgramKind): DraftSection[] => DRAFT_SECTIONS.filter(s => s.kinds.includes(kind));

export const draftSection = (id: DraftSectionId): DraftSection => DRAFT_SECTIONS.find(s => s.id === id)!;

const isBlank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

/** Chuẩn hóa để so: chuỗi rỗng coi như không có, số giữ đến 6 chữ số thập phân. */
function norm(v: unknown): string | number | null {
  if (isBlank(v)) return null;
  if (typeof v === 'number') return Math.round(v * 1e6) / 1e6;
  return String(v).trim().replace(/\s+/g, ' ');
}

const rowKey = (section: DraftSection, row: DraftRow) =>
  section.keyFields.map(k => String(norm(row[k]) ?? '').toLowerCase()).join(' | ');

/** Một ô khác kỳ trước. `before` null là dòng mới; `after` null là dòng bị bỏ. */
export interface RateProgramChange {
  section: string;
  row: string;
  field: string;
  kind: DraftFieldKind;
  before: string | number | null;
  after: string | number | null;
}

/** Nhãn của một dòng để người đọc nhận ra: ghép các cột khóa có giá trị. */
export function rowLabel(section: DraftSection, row: DraftRow): string {
  const parts = section.keyFields.map(k => {
    const field = section.fields.find(f => f.key === k);
    const v = norm(row[k]);
    if (v === null) return '';
    return field?.options?.find(o => o.value === v)?.label ?? String(v);
  }).filter(Boolean);
  return parts.join(' · ') || '(dòng không tên)';
}

/**
 * Các ô của bản nháp khác chương trình kỳ trước. Dòng khớp nhau theo cột khóa của từng phần;
 * dòng chỉ có ở một bên thì báo là dòng mới hoặc dòng bị bỏ. Không có kỳ trước thì mọi ô có giá trị đều là mới.
 */
export function diffRateProgram(kind: RateProgramKind, previous: RateProgramData | null, next: RateProgramData): RateProgramChange[] {
  const changes: RateProgramChange[] = [];
  for (const f of PROGRAM_FIELDS) {
    const before = previous ? norm(previous.program[f.key]) : null;
    const after = norm(next.program[f.key]);
    if (before !== after) changes.push({ section: 'Thông tin chung', row: '', field: f.label, kind: f.kind, before, after });
  }
  for (const section of sectionsFor(kind)) {
    const oldRows = previous?.sections[section.id] ?? [];
    const newRows = next.sections[section.id] ?? [];
    const oldByKey = new Map(oldRows.map(r => [rowKey(section, r), r]));
    const seen = new Set<string>();
    const valueFields = section.fields.filter(f => !section.keyFields.includes(f.key));
    for (const row of newRows) {
      const key = rowKey(section, row);
      seen.add(key);
      const old = oldByKey.get(key);
      for (const f of old ? valueFields : section.fields) {
        const before = old ? norm(old[f.key]) : null;
        const after = norm(row[f.key]);
        if (before !== after) changes.push({ section: section.label, row: rowLabel(section, row), field: f.label, kind: f.kind, before, after });
      }
    }
    for (const [key, row] of oldByKey) {
      if (seen.has(key)) continue;
      changes.push({ section: section.label, row: rowLabel(section, row), field: 'Cả dòng', kind: 'text', before: 'Có ở kỳ trước', after: null });
    }
  }
  return changes;
}

/** Lỗi của bản nháp trước khi lưu hoặc xác nhận: thiếu cột bắt buộc, số âm, tỉ lệ ngoài 0–100%. */
export function draftErrors(kind: RateProgramKind, data: RateProgramData): string[] {
  const errors: string[] = [];
  const check = (where: string, f: DraftField, v: unknown) => {
    if (f.required && isBlank(v)) errors.push(`${where}: thiếu "${f.label}".`);
    if (typeof v !== 'number') return;
    if (v < 0) errors.push(`${where}: "${f.label}" không được âm.`);
    if (f.kind === 'percent' && v > 1) errors.push(`${where}: "${f.label}" vượt 100%.`);
    if (f.kind === 'int' && !Number.isInteger(v)) errors.push(`${where}: "${f.label}" phải là số nguyên.`);
  };
  for (const f of PROGRAM_FIELDS) check('Thông tin chung', f, data.program[f.key]);
  const from = data.program.EffectiveFrom;
  const to = data.program.EffectiveTo;
  if (typeof from === 'string' && typeof to === 'string' && to && to < from) errors.push('Thông tin chung: hiệu lực đến trước hiệu lực từ.');
  for (const section of sectionsFor(kind)) {
    (data.sections[section.id] ?? []).forEach((row, i) => {
      for (const f of section.fields) check(`${section.label}, dòng ${i + 1}`, f, row[f.key]);
    });
  }
  return errors;
}

/** Đổi chuỗi người dùng gõ thành giá trị lưu; `undefined` khi gõ sai. Phần trăm nhận 8,45 hoặc 8.45. */
export function parseDraftInput(kind: DraftFieldKind, text: string): unknown {
  const t = text.trim();
  if (t === '') return null;
  if (kind === 'text' || kind === 'longtext' || kind === 'choice') return t;
  if (kind === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : undefined;
  const n = Number(kind === 'money' ? t.replace(/[.\s]/g, '').replace(',', '.') : t.replace(',', '.'));
  if (!Number.isFinite(n)) return undefined;
  if (kind === 'percent') return Math.round((n / 100) * 1e8) / 1e8;
  if (kind === 'int') return Number.isInteger(n) ? n : undefined;
  return n;
}

/** Chuỗi hiện trong ô nhập. */
export function draftInputText(kind: DraftFieldKind, value: unknown): string {
  if (isBlank(value)) return '';
  if (kind === 'percent' && typeof value === 'number') return String(Math.round(value * 100 * 1e6) / 1e6).replace('.', ',');
  return String(value);
}

/** Chương trình kỳ trước để so: bản đã xác nhận cùng loại, bắt đầu trước bản nháp, gần nhất. */
export function previousVerifiedProgram(programs: readonly RateProgram[], draft: RateProgram): RateProgram | null {
  return programs
    .filter(p => p.Id !== draft.Id && p.Kind === draft.Kind && p.SourceVerified && p.EffectiveFrom < draft.EffectiveFrom)
    .sort((a, b) => (a.EffectiveFrom < b.EffectiveFrom ? 1 : -1))[0] ?? null;
}

/** Giá trị hiện trong danh sách chênh lệch: phần trăm kèm dấu %, tiền có dấu chấm ngăn nghìn, trống là "trống". */
export function formatDraftValue(kind: DraftFieldKind, value: string | number | null): string {
  if (value === null) return 'trống';
  if (kind === 'percent' && typeof value === 'number') return `${draftInputText('percent', value)}%`;
  if (kind === 'money' && typeof value === 'number') return value.toLocaleString('vi-VN');
  if (kind === 'choice') {
    const all = [...DEPOSIT_CHANNELS, ...DEPOSIT_PAYOUTS] as readonly { value: string; label: string }[];
    return all.find(o => o.value === value)?.label ?? String(value);
  }
  return String(value);
}
