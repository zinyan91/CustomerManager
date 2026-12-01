import type { ChargeCodeRow, FeeSection } from './types';

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export interface SmsFeeResult {
  rawFee: number;
  billedFee: number;
  extraMessages: number;
  capped: boolean;
}

const SMS_BASE_FEE = 15_000;
const SMS_INCLUDED = 20;
const SMS_EXTRA_UNIT_FEE = 800;
const SMS_MAX_CAP = 200_000;

/** Tính phí SMS Banking theo Phụ lục 04 QĐ 2932/2026/QĐ-BĐH (chưa bao gồm VAT). */
export function calculateSmsBankingFee(messageCount: number): SmsFeeResult {
  const n = Number.isFinite(messageCount) ? Math.max(0, Math.floor(messageCount)) : 0;
  if (n === 0) return { rawFee: 0, billedFee: 0, extraMessages: 0, capped: false };
  const extraMessages = Math.max(0, n - SMS_INCLUDED);
  const rawFee = SMS_BASE_FEE + extraMessages * SMS_EXTRA_UNIT_FEE;
  const billedFee = Math.min(SMS_MAX_CAP, rawFee);
  return { rawFee, billedFee, extraMessages, capped: rawFee > SMS_MAX_CAP };
}

export function filterFeeSections(sections: readonly FeeSection[], query: string): FeeSection[] {
  const q = normalizeSearchText(query);
  if (!q) return [...sections];
  return sections
    .map((sec) => {
      if (normalizeSearchText(sec.title).includes(q)) return sec;
      const rows = sec.rows.filter((r) =>
        normalizeSearchText(`${r.item} ${r.customerFee} ${r.staffFee ?? ''} ${r.note ?? ''}`).includes(q),
      );
      return { ...sec, rows };
    })
    .filter((sec) => sec.rows.length > 0);
}

export function filterChargeCodes(rows: readonly ChargeCodeRow[], query: string): ChargeCodeRow[] {
  const q = normalizeSearchText(query);
  if (!q) return [...rows];
  return rows.filter((r) =>
    normalizeSearchText(`${r.group} ${r.name} ${r.chargeCode} ${r.accountPseudonym}`).includes(q),
  );
}
