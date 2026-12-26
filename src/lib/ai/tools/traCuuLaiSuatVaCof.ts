import {
  fetchDepositRateAuthoritiesAPI,
  fetchRateProgramConditionsAPI,
  fetchRateProgramFeeOptionsAPI,
  fetchRateProgramPrepaymentFeesAPI,
  fetchRateProgramsAPI,
  fetchRateProgramTiersAPI,
} from '../../api/rateQuoteApi';
import { fetchCofProgramsAPI, fetchCofRateItemsAPI, fetchCofStandardRatesAPI } from '../../api/cofApi';
import {
  COF_RATE_COLUMNS,
  COF_SECTION_LABELS,
  findActiveCofProgram,
  type CofProgram,
  type CofRateItem,
  type CofSection,
  type CofStandardRate,
} from '../../cof';
import {
  findActiveProgram,
  type DepositRateAuthority,
  type RateProgram,
  type RateProgramCondition,
  type RateProgramFeeOption,
  type RateProgramKind,
  type RateProgramPrepaymentFee,
  type RateProgramTier,
} from '../../rateQuote';
import { formatRateForCustomer as rateText } from '../../rateSheet';
import { foldSearch } from '../../textFold';
import { fmtDate, fmtMoney, todayIso } from '../../utils';
import type { ToolTable } from '../toolLoop';

export const TEN_CONG_CU_LAI_SUAT = 'traCuuLaiSuatVaCof';

export type PhanMucLaiSuat = 'tat-ca' | 'cho-vay-ngan-han' | 'cho-vay-tdh' | 'huy-dong' | 'cof';

export const KHAI_BAO_CONG_CU_LAI_SUAT = {
  name: TEN_CONG_CU_LAI_SUAT,
  description:
    'Tra cứu trực tiếp biểu lãi suất cho vay ngắn hạn, cho vay trung dài hạn, lãi suất huy động tiết kiệm (tại quầy/online/CASA/thẩm quyền/FTP mua VOF) và bảng giá mua bán vốn nội bộ (COF) đang lưu trên hệ thống.',
  parameters: {
    type: 'OBJECT',
    properties: {
      phanMuc: {
        type: 'STRING',
        description:
          'Loại biểu cần tra: "tat-ca" (mặc định), "cho-vay-ngan-han", "cho-vay-tdh", "huy-dong", hoặc "cof".',
      },
      tuKhoa: {
        type: 'STRING',
        description: 'Từ khóa lọc theo kỳ hạn, gói vay, kênh gửi, bậc số dư hoặc chỉ tiêu COF.',
      },
      ngayHieuLuc: {
        type: 'STRING',
        description: 'Ngày cần tra hiệu lực theo định dạng YYYY-MM-DD (mặc định là hôm nay).',
      },
    },
  },
};

export interface LaiSuatCofToolDeps {
  canReadRates?: boolean;
  canReadCof?: boolean;
  today?: () => string;
  fetchRatePrograms?: () => Promise<RateProgram[]>;
  fetchTiers?: (programIds: number[]) => Promise<RateProgramTier[]>;
  fetchPrepayFees?: (programIds: number[]) => Promise<RateProgramPrepaymentFee[]>;
  fetchFeeOptions?: (programIds: number[]) => Promise<RateProgramFeeOption[]>;
  fetchConditions?: (programIds: number[]) => Promise<RateProgramCondition[]>;
  fetchAuthorities?: (programIds: number[]) => Promise<DepositRateAuthority[]>;
  fetchCofPrograms?: () => Promise<CofProgram[]>;
  fetchCofStandardRates?: (programId: number) => Promise<CofStandardRate[]>;
  fetchCofRateItems?: (programId: number) => Promise<CofRateItem[]>;
}



const KIND_LABELS: Record<RateProgramKind, string> = {
  cho_vay_ngan_han: 'Cho vay ngắn hạn',
  cho_vay_trung_dai_han: 'Cho vay trung dài hạn',
  huy_dong: 'Huy động vốn',
};

const CHANNEL_LABELS: Record<string, string> = {
  quay: 'Tại quầy',
  online: 'Online',
  ftp: 'FTP mua (VOF)',
};

const PAYOUT_LABELS: Record<string, string> = {
  cuoi_ky: 'Cuối kỳ',
  hang_thang: 'Hàng tháng',
  hang_quy: 'Hàng quý',
  tra_truoc: 'Trả trước',
};

function chonPhanMuc(raw: unknown): PhanMucLaiSuat {
  const s = foldSearch(typeof raw === 'string' ? raw : '');
  if (s === 'cho-vay-ngan-han' || s === 'cho vay ngan han') return 'cho-vay-ngan-han';
  if (s === 'dai-han' || s === 'cho-vay-dai-han' || s === 'cho-vay-tdh' || s === 'cho vay trung dai han' || s === 'cho-vay-trung-dai-han') return 'cho-vay-tdh';
  if (['huy-dong','huy dong','vof','ftp'].includes(s)) return 'huy-dong';
  if (s === 'cof') return 'cof';
  return 'tat-ca';
}

function dinhDangChuongTrinhLaiSuat(
  kind: RateProgramKind,
  programs: RateProgram[],
  tiers: RateProgramTier[],
  prepayFees: RateProgramPrepaymentFee[],
  feeOptions: RateProgramFeeOption[],
  conditions: RateProgramCondition[],
  authorities: DepositRateAuthority[],
  onDate: string,
  tuKhoa: string
): string {
  const program = findActiveProgram(programs, kind, onDate);
  if (!program) {
    return `### ${KIND_LABELS[kind]}\n- Không có chương trình hiệu lực tại ngày tra cứu.`;
  }

  const kw = foldSearch(tuKhoa);
  const statusTag = program.SourceVerified ? 'Đã đối chiếu văn bản gốc' : 'Bản nháp chưa đối chiếu';
  const effectiveRange = `${fmtDate(program.EffectiveFrom)}${program.EffectiveTo ? ` → ${fmtDate(program.EffectiveTo)}` : ' → nay'}`;
  const lines: string[] = [
    `### ${KIND_LABELS[kind]}: ${program.Name} (VB: ${program.DocumentNumber || '—'})`,
    `- Hiệu lực: **${effectiveRange}** | Trạng thái: ${statusTag}`,
  ];
  if (program.FloatingBaseLabel || program.FloatingSpreadAnnual !== null && program.FloatingSpreadAnnual !== undefined) {
    lines.push(
      `- Thả nổi sau ưu đãi: ${program.FloatingBaseLabel || 'LS cơ sở'} + ${rateText(program.FloatingSpreadAnnual)}/năm | Điều chỉnh: ${program.RateResetMonths ?? '—'} tháng/lần`
    );
  }
  if (program.QuotaVnd !== null && program.QuotaVnd !== undefined) {
    lines.push(`- Hạn mức gói: ${fmtMoney(program.QuotaVnd)}`);
  }

  const pTiers = tiers.filter((t) => t.ProgramId === program.Id);
  const filteredTiers = kw
    ? pTiers.filter((t) =>
        foldSearch(
          `${t.PackageCode ?? ''} ${t.Label} ${CHANNEL_LABELS[t.Channel ?? ''] ?? t.Channel ?? ''} ${t.BalanceTierLabel ?? ''} ${PAYOUT_LABELS[t.PayoutMode ?? ''] ?? t.PayoutMode ?? ''} ${t.Note ?? ''}`
        ).includes(kw)
      )
    : pTiers;

  if (filteredTiers.length > 0) {
    if (kind === 'huy_dong') {
      lines.push('| Kênh | Bậc số dư | Kỳ hạn / Nhãn | Trả lãi | Lãi suất (%/năm) | Ghi chú |');
      lines.push('| --- | --- | --- | --- | --- | --- |');
      for (const t of filteredTiers) {
        const rate = rateText(t.RateAnnual);
        lines.push(
          `| ${CHANNEL_LABELS[t.Channel ?? ''] ?? t.Channel ?? '—'} | ${t.BalanceTierLabel || 'Chung'} | ${t.Label} | ${PAYOUT_LABELS[t.PayoutMode ?? ''] ?? t.PayoutMode ?? '—'} | ${rate} | ${t.Note || '—'} |`
        );
      }
    } else {
      lines.push('| Gói / Kỳ hạn | Cố định | Kỳ hạn tối thiểu | Lãi suất (%/năm) | Phí tối thiểu | Ghi chú |');
      lines.push('| --- | --- | --- | --- | --- | --- |');
      for (const t of filteredTiers) {
        const rate = rateText(t.RateAnnual);
        const fixed = t.FixedMonths !== null && t.FixedMonths !== undefined ? `${t.FixedMonths}T` : '—';
        const minTenor = t.MinTenorMonths !== null && t.MinTenorMonths !== undefined ? `${t.MinTenorMonths}T` : '—';
        const minFee = rateText(t.MinFeeRatio);
        lines.push(`| ${t.Label} | ${fixed} | ${minTenor} | ${rate} | ${minFee} | ${t.Note || '—'} |`);
      }
    }
  } else if (kw) {
    lines.push(`- Không có dòng lãi suất nào khớp "${tuKhoa}".`);
  }

  const pPrepay = prepayFees.filter((f) => f.ProgramId === program.Id);
  if (pPrepay.length > 0 && (!kw || kw.includes('tra truoc') || kw.includes('phi'))) {
    lines.push('', '**Phí trả nợ trước hạn:**');
    pPrepay.forEach((f) => {
      const years = f.YearTo ? `Năm ${f.YearFrom}–${f.YearTo}` : `Từ năm ${f.YearFrom}`;
      lines.push(`- ${years}: **${rateText(f.FeeRatio)}**${f.AppliesTo ? ` (${f.AppliesTo})` : ''}${f.Note ? ` — ${f.Note}` : ''}`);
    });
  }

  const pFeeOpts = feeOptions.filter((o) => o.ProgramId === program.Id);
  if (pFeeOpts.length > 0 && (!kw || pFeeOpts.some((o) => foldSearch(`${o.OptionLabel} ${o.PackageGroup}`).includes(kw)))) {
    lines.push('', '**Tùy chọn phí bổ sung:**');
    pFeeOpts.forEach((o) => {
      lines.push(`- ${o.PackageGroup} · ${o.OptionLabel}: Min ${rateText(o.MinFeeRatio)} / Quầy ${rateText(o.CounterFeeRatio)}`);
    });
  }

  const pAuth = authorities.filter((a) => a.ProgramId === program.Id);
  if (pAuth.length > 0 && (!kw || kw.includes('tham quyen') || kw.includes('dieu chinh'))) {
    lines.push('', '**Thẩm quyền điều chỉnh lãi huy động:**');
    pAuth.forEach((a) => {
      lines.push(`- ${a.TenorLabel} (${a.AuthorityLevel}): Hiện hành ${rateText(a.CurrentRate)} → Tối đa ${rateText(a.AdjustedRate)}`);
    });
  }

  const pConds = conditions.filter((c) => c.ProgramId === program.Id);
  if (pConds.length > 0 && !kw) {
    lines.push('', '**Điều kiện chính:**');
    pConds.forEach((c) => {
      lines.push(`- ${c.Heading ? `**${c.Heading}:** ` : ''}${c.Content}`);
    });
  }

  return lines.join('\n');
}

function dinhDangCof(

  standardRates: CofStandardRate[],
  rateItems: CofRateItem[],
  chosen: CofProgram | null,
  tuKhoa: string
): string {
  if (!chosen) return '### Bảng giá mua bán vốn nội bộ (COF)\n- Không có COF hiệu lực tại ngày tra cứu.';
  const kw = foldSearch(tuKhoa);

  const lines: string[] = [
    `### Bảng giá mua bán vốn nội bộ (COF): ${chosen.Name} (VB: ${chosen.DocumentNumber || '—'})`,
    `- Hiệu lực: **${fmtDate(chosen.EffectiveFrom)}${chosen.EffectiveTo ? ` → ${fmtDate(chosen.EffectiveTo)}` : ' → nay'}**`,
  ];

  const stdMatched = kw
    ? standardRates.filter((r) => foldSearch(`${r.TenorLabel} ${COF_SECTION_LABELS[r.Section as CofSection] ?? r.Section}`).includes(kw))
    : standardRates;
  if (stdMatched.length > 0) {
    const headers = ['Kỳ hạn', ...COF_RATE_COLUMNS.map((c) => c.label)];
    lines.push(`| ${headers.join(' | ')} |`);
    lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
    stdMatched.forEach((r) => {
      const vals = COF_RATE_COLUMNS.map((c) => {
        const v = r[c.key];
        return rateText(v);
      });
      lines.push(`| ${r.TenorLabel} | ${vals.join(' | ')} |`);
    });
  }

  const itemMatched = kw
    ? rateItems.filter((it) => foldSearch(`${it.GroupLabel ?? ''} ${it.Label} ${it.Formula ?? ''} ${it.Note ?? ''}`).includes(kw))
    : rateItems;
  if (itemMatched.length > 0) {
    lines.push('', '**Các mục COF đặc thù / điều chỉnh:**');
    itemMatched.forEach((it) => {
      const ratePart = it.RateAnnual !== null && it.RateAnnual !== undefined ? `**${rateText(it.RateAnnual)}/năm**` : it.Formula || '—';
      lines.push(`- ${it.GroupLabel ? `[${it.GroupLabel}] ` : ''}${it.Label}: ${ratePart}${it.Note ? ` (${it.Note})` : ''}`);
    });
  }

  if (stdMatched.length === 0 && itemMatched.length === 0 && kw) {
    lines.push(`- Không có chỉ tiêu COF nào khớp "${tuKhoa}".`);
  }
  return lines.join('\n');
}

export function taoCongCuLaiSuatVaCof(deps: LaiSuatCofToolDeps = {}): ToolTable {
  const getToday = deps.today ?? todayIso;
  const getPrograms = deps.fetchRatePrograms ?? fetchRateProgramsAPI;
  const getTiers = deps.fetchTiers ?? fetchRateProgramTiersAPI;
  const getPrepay = deps.fetchPrepayFees ?? fetchRateProgramPrepaymentFeesAPI;
  const getFeeOpts = deps.fetchFeeOptions ?? fetchRateProgramFeeOptionsAPI;
  const getConds = deps.fetchConditions ?? fetchRateProgramConditionsAPI;
  const getAuths = deps.fetchAuthorities ?? fetchDepositRateAuthoritiesAPI;
  const getCofPrograms = deps.fetchCofPrograms ?? fetchCofProgramsAPI;
  const getCofStd = deps.fetchCofStandardRates ?? fetchCofStandardRatesAPI;
  const getCofItems = deps.fetchCofRateItems ?? fetchCofRateItemsAPI;

  const allowRates = deps.canReadRates === true;
  const allowCof = deps.canReadCof === true;

  return {
    [TEN_CONG_CU_LAI_SUAT]: async (args) => {
      if (!allowRates && !allowCof) {
        return {
          khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền module Lãi suất và vốn để tra cứu lãi suất hoặc COF.',
        };
      }
      const phanMuc = chonPhanMuc(args.phanMuc);
      const tuKhoa = typeof args.tuKhoa === 'string' ? args.tuKhoa.trim() : '';
      const rawDate = typeof args.ngayHieuLuc === 'string' ? args.ngayHieuLuc.trim() : '';
      const onDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getToday();

      const needRates = phanMuc !== 'cof' && allowRates;
      const needCof = (phanMuc === 'tat-ca' || phanMuc === 'cof') && allowCof;

      if (!needRates && !needCof) {
        return {
          khongCoQuyen: phanMuc === 'cof'
            ? 'Tài khoản hiện tại chưa được cấp quyền xem bảng giá mua bán vốn nội bộ (COF).'
            : 'Tài khoản hiện tại chưa được cấp quyền xem biểu lãi suất.',
        };
      }

      const [programs, cofPrograms] = await Promise.all([
        needRates ? getPrograms() : Promise.resolve([] as RateProgram[]),
        needCof ? getCofPrograms() : Promise.resolve([] as CofProgram[]),
      ]);

      const sections: string[] = [];

      if (needRates) {
        const targetKinds: RateProgramKind[] =
          phanMuc === 'cho-vay-ngan-han'
            ? ['cho_vay_ngan_han']
            : phanMuc === 'cho-vay-tdh'
              ? ['cho_vay_trung_dai_han']
              : phanMuc === 'huy-dong'
                ? ['huy_dong']
                : ['cho_vay_ngan_han', 'cho_vay_trung_dai_han', 'huy_dong'];

        const selectedIds = targetKinds
          .map((k) => findActiveProgram(programs, k, onDate)?.Id)
          .filter((id): id is number => typeof id === 'number');

        const [tiers, prepayFees, feeOptions, conditions, authorities] =
          selectedIds.length > 0
            ? await Promise.all([
                getTiers(selectedIds),
                getPrepay(selectedIds),
                getFeeOpts(selectedIds),
                getConds(selectedIds),
                getAuths(selectedIds),
              ])
            : [[], [], [], [], []];

        for (const kind of targetKinds) {
          sections.push(
            dinhDangChuongTrinhLaiSuat(kind, programs, tiers, prepayFees, feeOptions, conditions, authorities, onDate, tuKhoa)
          );
        }
      }

      if (needCof) {
        const activeCof = findActiveCofProgram(cofPrograms, onDate);
        const [stdRates, rateItems] = activeCof
          ? await Promise.all([getCofStd(activeCof.Id), getCofItems(activeCof.Id)])
          : [[], []];
        sections.push(dinhDangCof(stdRates, rateItems, activeCof, tuKhoa));
      }

      return {
        ngayTraCuu: onDate,
        phanMuc,
        noiDung: sections.join('\n\n'),
      };
    },
  };
}
