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
import { foldSearch } from '../../textFold';
import { fmtDate, fmtMoney, todayIso } from '../../utils';
import type { ToolTable } from '../toolLoop';

export const TEN_CONG_CU_LAI_SUAT = 'traCuuLaiSuatVaCof';

export type PhanMucLaiSuat = 'tat-ca' | 'cho-vay-ngan-han' | 'cho-vay-tdh' | 'huy-dong' | 'cof';

export const KHAI_BAO_CONG_CU_LAI_SUAT = {
  name: TEN_CONG_CU_LAI_SUAT,
  description:
    'Tra cứu trực tiếp biểu lãi suất cho vay ngắn hạn, cho vay trung dài hạn, lãi suất huy động tiết kiệm (tại quầy/online/CASA/thẩm quyền) và bảng giá mua bán vốn nội bộ (COF) đang lưu trên hệ thống.',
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

const MAX_ROWS_PER_TABLE = 35;

const KIND_LABELS: Record<RateProgramKind, string> = {
  cho_vay_ngan_han: 'Cho vay ngắn hạn',
  cho_vay_trung_dai_han: 'Cho vay trung dài hạn',
  huy_dong: 'Huy động vốn',
};

const CHANNEL_LABELS: Record<string, string> = {
  quay: 'Tại quầy',
  online: 'Online',
  ftp: 'FTP',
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
  if (s === 'cho-vay-tdh' || s === 'cho vay trung dai han' || s === 'cho-vay-trung-dai-han') return 'cho-vay-tdh';
  if (s === 'huy-dong' || s === 'huy dong') return 'huy-dong';
  if (s === 'cof') return 'cof';
  return 'tat-ca';
}

function chonChuongTrinh(programs: RateProgram[], kind: RateProgramKind, onDate: string): { program: RateProgram | null; fallbackLatest: boolean } {
  const active = findActiveProgram(programs, kind, onDate);
  if (active) return { program: active, fallbackLatest: false };
  const sameKind = programs
    .filter((p) => p.Kind === kind)
    .sort((a, b) => b.EffectiveFrom.localeCompare(a.EffectiveFrom));
  if (sameKind.length === 0) return { program: null, fallbackLatest: false };
  return { program: sameKind[0], fallbackLatest: true };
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
  const { program, fallbackLatest } = chonChuongTrinh(programs, kind, onDate);
  if (!program) {
    return `### ${KIND_LABELS[kind]}\n- Hệ thống chưa có chương trình nào.`;
  }

  const kw = foldSearch(tuKhoa);
  const statusTag = program.SourceVerified ? 'Đã đối chiếu văn bản gốc' : 'Bản nháp chưa đối chiếu';
  const effectiveRange = `${fmtDate(program.EffectiveFrom)}${program.EffectiveTo ? ` → ${fmtDate(program.EffectiveTo)}` : ' → nay'}`;
  const lines: string[] = [
    `### ${KIND_LABELS[kind]}: ${program.Name} (VB: ${program.DocumentNumber || '—'})`,
    `- Hiệu lực: **${effectiveRange}** | Trạng thái: ${statusTag}${fallbackLatest ? ` *(Chưa có bản hiệu lực đúng ngày ${fmtDate(onDate)}, đang lấy bản gần nhất)*` : ''}`,
  ];
  if (program.FloatingBaseLabel || program.FloatingSpreadAnnual !== null && program.FloatingSpreadAnnual !== undefined) {
    lines.push(
      `- Thả nổi sau ưu đãi: ${program.FloatingBaseLabel || 'LS cơ sở'} + ${program.FloatingSpreadAnnual ?? '—'}%/năm | Điều chỉnh: ${program.RateResetMonths ?? '—'} tháng/lần`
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
    const shown = filteredTiers.slice(0, MAX_ROWS_PER_TABLE);
    if (kind === 'huy_dong') {
      lines.push('| Kênh | Bậc số dư | Kỳ hạn / Nhãn | Trả lãi | Lãi suất (%/năm) | Ghi chú |');
      lines.push('| --- | --- | --- | --- | --- | --- |');
      for (const t of shown) {
        const rate = t.RateAnnual !== null && t.RateAnnual !== undefined ? `${t.RateAnnual}%` : '—';
        lines.push(
          `| ${CHANNEL_LABELS[t.Channel ?? ''] ?? t.Channel ?? '—'} | ${t.BalanceTierLabel || 'Chung'} | ${t.Label} | ${PAYOUT_LABELS[t.PayoutMode ?? ''] ?? t.PayoutMode ?? '—'} | ${rate} | ${t.Note || '—'} |`
        );
      }
    } else {
      lines.push('| Gói / Kỳ hạn | Cố định | Kỳ hạn tối thiểu | Lãi suất (%/năm) | Phí tối thiểu | Ghi chú |');
      lines.push('| --- | --- | --- | --- | --- | --- |');
      for (const t of shown) {
        const rate = t.RateAnnual !== null && t.RateAnnual !== undefined ? `${t.RateAnnual}%` : '—';
        const fixed = t.FixedMonths !== null && t.FixedMonths !== undefined ? `${t.FixedMonths}T` : '—';
        const minTenor = t.MinTenorMonths !== null && t.MinTenorMonths !== undefined ? `${t.MinTenorMonths}T` : '—';
        const minFee = t.MinFeeRatio !== null && t.MinFeeRatio !== undefined ? `${t.MinFeeRatio}%` : '—';
        lines.push(`| ${t.Label} | ${fixed} | ${minTenor} | ${rate} | ${minFee} | ${t.Note || '—'} |`);
      }
    }
    if (filteredTiers.length > shown.length) {
      lines.push(`*(Hiển thị ${shown.length}/${filteredTiers.length} dòng; truyền thêm \`tuKhoa\` để lọc chính xác.)*`);
    }
  } else if (kw) {
    lines.push(`- Không có dòng lãi suất nào khớp "${tuKhoa}".`);
  }

  const pPrepay = prepayFees.filter((f) => f.ProgramId === program.Id);
  if (pPrepay.length > 0 && (!kw || kw.includes('tra truoc') || kw.includes('phi'))) {
    lines.push('', '**Phí trả nợ trước hạn:**');
    pPrepay.forEach((f) => {
      const years = f.YearTo ? `Năm ${f.YearFrom}–${f.YearTo}` : `Từ năm ${f.YearFrom}`;
      lines.push(`- ${years}: **${f.FeeRatio ?? 0}%**${f.AppliesTo ? ` (${f.AppliesTo})` : ''}${f.Note ? ` — ${f.Note}` : ''}`);
    });
  }

  const pFeeOpts = feeOptions.filter((o) => o.ProgramId === program.Id);
  if (pFeeOpts.length > 0 && (!kw || pFeeOpts.some((o) => foldSearch(`${o.OptionLabel} ${o.PackageGroup}`).includes(kw)))) {
    lines.push('', '**Tùy chọn phí bổ sung:**');
    pFeeOpts.slice(0, 10).forEach((o) => {
      lines.push(`- ${o.PackageGroup} · ${o.OptionLabel}: Min ${o.MinFeeRatio ?? '—'}% / Quầy ${o.CounterFeeRatio ?? '—'}%`);
    });
  }

  const pAuth = authorities.filter((a) => a.ProgramId === program.Id);
  if (pAuth.length > 0 && (!kw || kw.includes('tham quyen') || kw.includes('dieu chinh'))) {
    lines.push('', '**Thẩm quyền điều chỉnh lãi huy động:**');
    pAuth.slice(0, 15).forEach((a) => {
      lines.push(`- ${a.TenorLabel} (${a.AuthorityLevel}): Hiện hành ${a.CurrentRate ?? '—'}% → Tối đa ${a.AdjustedRate ?? '—'}%`);
    });
  }

  const pConds = conditions.filter((c) => c.ProgramId === program.Id);
  if (pConds.length > 0 && !kw) {
    lines.push('', '**Điều kiện chính:**');
    pConds.slice(0, 6).forEach((c) => {
      lines.push(`- ${c.Heading ? `**${c.Heading}:** ` : ''}${c.Content}`);
    });
  }

  return lines.join('\n');
}

function dinhDangCof(
  programs: CofProgram[],
  standardRates: CofStandardRate[],
  rateItems: CofRateItem[],
  chosen: CofProgram | null,
  onDate: string,
  tuKhoa: string
): string {
  if (!chosen) return '### Bảng giá mua bán vốn nội bộ (COF)\n- Hệ thống chưa có chương trình COF nào.';
  const kw = foldSearch(tuKhoa);
  const isFallback = !findActiveCofProgram(programs, onDate);
  const lines: string[] = [
    `### Bảng giá mua bán vốn nội bộ (COF): ${chosen.Name} (VB: ${chosen.DocumentNumber || '—'})`,
    `- Hiệu lực: **${fmtDate(chosen.EffectiveFrom)}${chosen.EffectiveTo ? ` → ${fmtDate(chosen.EffectiveTo)}` : ' → nay'}**${isFallback ? ` *(Đang lấy bản gần nhất)*` : ''}`,
  ];

  const stdMatched = kw
    ? standardRates.filter((r) => foldSearch(`${r.TenorLabel} ${COF_SECTION_LABELS[r.Section as CofSection] ?? r.Section}`).includes(kw))
    : standardRates;
  if (stdMatched.length > 0) {
    const headers = ['Kỳ hạn', ...COF_RATE_COLUMNS.map((c) => c.label)];
    lines.push(`| ${headers.join(' | ')} |`);
    lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
    stdMatched.slice(0, MAX_ROWS_PER_TABLE).forEach((r) => {
      const vals = COF_RATE_COLUMNS.map((c) => {
        const v = r[c.key];
        return v !== null && v !== undefined ? `${v}%` : '—';
      });
      lines.push(`| ${r.TenorLabel} | ${vals.join(' | ')} |`);
    });
  }

  const itemMatched = kw
    ? rateItems.filter((it) => foldSearch(`${it.GroupLabel ?? ''} ${it.Label} ${it.Formula ?? ''} ${it.Note ?? ''}`).includes(kw))
    : rateItems;
  if (itemMatched.length > 0) {
    lines.push('', '**Các mục COF đặc thù / điều chỉnh:**');
    itemMatched.slice(0, 25).forEach((it) => {
      const ratePart = it.RateAnnual !== null && it.RateAnnual !== undefined ? `**${it.RateAnnual}%/năm**` : it.Formula || '—';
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

  return {
    [TEN_CONG_CU_LAI_SUAT]: async (args) => {
      const phanMuc = chonPhanMuc(args.phanMuc);
      const tuKhoa = typeof args.tuKhoa === 'string' ? args.tuKhoa.trim() : '';
      const rawDate = typeof args.ngayHieuLuc === 'string' ? args.ngayHieuLuc.trim() : '';
      const onDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getToday();

      const needRates = phanMuc !== 'cof';
      const needCof = phanMuc === 'tat-ca' || phanMuc === 'cof';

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
          .map((k) => chonChuongTrinh(programs, k, onDate).program?.Id)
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
        const activeCof =
          findActiveCofProgram(cofPrograms, onDate) ??
          [...cofPrograms].sort((a, b) => b.EffectiveFrom.localeCompare(a.EffectiveFrom))[0] ??
          null;
        const [stdRates, rateItems] = activeCof
          ? await Promise.all([getCofStd(activeCof.Id), getCofItems(activeCof.Id)])
          : [[], []];
        sections.push(dinhDangCof(cofPrograms, stdRates, rateItems, activeCof, onDate, tuKhoa));
      }

      return {
        ngayTraCuu: onDate,
        phanMuc,
        noiDung: sections.join('\n\n'),
      };
    },
  };
}
