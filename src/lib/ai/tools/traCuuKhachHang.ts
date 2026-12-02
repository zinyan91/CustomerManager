import type {
  CardContract,
  Collateral,
  CreditContract,
  Customer,
  LoanContract,
  MortgageContract,
  PledgeBundle,
} from '../../../types';
import { fetchCardContractsByCustomerAPI } from '../../api/cardContractApi';
import { fetchCollateralsByCustomerAPI } from '../../api/collateralApi';
import { fetchCreditContractsByCustomerAPI } from '../../api/creditContractApi';
import { fetchCustomersStrictAPI } from '../../api/customerApi';
import {
  fetchContractsByCustomerAPI,
  fetchOverdueSchedulesAPI,
  fetchPaidPrincipalForContractsAPI,
} from '../../api/loanContractApi';
import { fetchMortgageContractsAPI } from '../../api/mortgageContractApi';
import { fetchPledgeLoanBundleByCustomerAPI } from '../../api/pledgeLoanApi';
import { fetchSavingsBooksByCustomerAPI } from '../../api/savingsBookApi';
import { appraisalExpiryDate, collateralValue, getEffectiveLtv } from '../../collateralMath';
import { buildCustomerContext } from '../../customerContext';
import { countCustomersByStatus, isCustomerArchived } from '../../customerStatus';
import { outstandingOf } from '../../loanMath';
import { normalizeSearch } from '../../officialDoc/normalize';
import { getActiveOwnerScope } from '../../ownerScopeStore';
import { outstandingPrincipal } from '../../pledgeLoanMath';
import { savingsMaturityDate, savingsPrincipalVnd } from '../../savingsBook';
import { fmtDate, fmtMoney, todayIso } from '../../utils';
import type { ToolTable } from '../toolLoop';

export const TEN_CONG_CU_KHACH_HANG = 'traCuuKhachHang';

export const KHAI_BAO_CONG_CU_KHACH_HANG = {
  name: TEN_CONG_CU_KHACH_HANG,
  description:
    'Tra cứu tệp khách hàng THẬT đang quản lý trong hệ thống CustomerManager (theo phạm vi tài khoản hiện tại) và đọc chi tiết hồ sơ 360 độ: nhân thân, KHLQ, tổng dư nợ, nhóm nợ, HĐTD, KUNN, TSBĐ, HĐTC, thẻ tín dụng, sổ tiết kiệm & cầm cố. Luôn gọi công cụ này khi người dùng hỏi danh sách khách hàng thật hoặc hỏi hồ sơ của một khách hàng cụ thể — không dùng dữ liệu mẫu minh họa.',
  parameters: {
    type: 'OBJECT',
    properties: {
      tuKhoa: {
        type: 'STRING',
        description:
          'Tên khách hàng, mã CIF, số CCCD/CMND hoặc SĐT (bỏ trống nếu muốn xem tổng quan & danh sách tệp khách hàng hiện có).',
      },
      trangThai: {
        type: 'STRING',
        description: 'Lọc theo trạng thái hồ sơ: "active" (đang làm việc, mặc định), "archived" (đã lưu trữ) hoặc "ALL".',
      },
      trangSo: {
        type: 'NUMBER',
        description: 'Số trang danh sách (mỗi trang 50 KH khi liệt kê danh sách, mặc định 1).',
      },
    },
  },
};

const PAGE_SIZE = 50;
const MAX_DETAIL_CUSTOMERS = 3;

export type HoSo360KhachHang = {
  customer: Customer;
  creditContracts: CreditContract[];
  kunns: LoanContract[];
  paidPrincipal: Record<number, number>;
  overdueSchedules: Awaited<ReturnType<typeof fetchOverdueSchedulesAPI>>;
  collaterals: Collateral[];
  mortgages: MortgageContract[];
  cards: CardContract[];
  pledge: PledgeBundle;
};

export interface KhachHangToolDeps {
  canReadCustomers: boolean;
  today?: () => string;
  fetchCustomers?: () => Promise<Customer[]>;
  fetchCustomer360?: (customer: Customer, today: string) => Promise<HoSo360KhachHang>;
}

const khopTuKhoa = (c: Customer, kwNorm: string): boolean => {
  if (!kwNorm) return true;
  const hay = [c.FullName, c.CifKh, c.NationalId, c.Phone, c.SpouseName, c.Email, String(c.Id)]
    .filter(Boolean)
    .map((v) => normalizeSearch(String(v)))
    .join(' ');
  return hay.includes(kwNorm) || kwNorm.split(/\s+/).every((token) => hay.includes(token));
};

const locTrangThai = (list: Customer[], trangThai: unknown): { items: Customer[]; label: string } => {
  const s = String(trangThai ?? '').trim().toUpperCase();
  if (s === 'ALL') return { items: list, label: 'Tất cả' };
  if (s === 'ARCHIVED') return { items: list.filter((c) => isCustomerArchived(c)), label: 'Đã lưu trữ' };
  return { items: list.filter((c) => !isCustomerArchived(c)), label: 'Đang làm việc' };
};

export function dinhDangDanhSachKhachHang(
  allCustomers: Customer[],
  filtered: Customer[],
  opts: { tuKhoa: string; statusLabel: string; trangSo: number }
): string {
  const counts = countCustomersByStatus(allCustomers);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(opts.trangSo || 1)), totalPages);
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const lines = [
    `### Tệp khách hàng thật trên hệ thống (${opts.statusLabel}${opts.tuKhoa ? ` | lọc "${opts.tuKhoa}"` : ''})`,
    `- Tổng toàn tệp phạm vi hiện tại: **${counts.ALL} KH** (Đang làm việc: **${counts.active}** | Đã lưu trữ: **${counts.archived}**).`,
  ];
  if (filtered.length === 0) {
    lines.push(opts.tuKhoa ? `- Không tìm thấy khách hàng nào khớp "${opts.tuKhoa}".` : '- Chưa có khách hàng nào trong mục này.');
    return lines.join('\n');
  }
  lines.push(`- Hiển thị trang ${page}/${totalPages} (**${slice.length}/${filtered.length}** kết quả khớp):`);
  lines.push('| STT | Họ tên | Mã CIF | CCCD/CMND | SĐT | Trạng thái |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  slice.forEach((c, idx) => {
    const stt = (page - 1) * PAGE_SIZE + idx + 1;
    const status = isCustomerArchived(c) ? 'Đã lưu trữ' : 'Đang làm việc';
    lines.push(`| ${stt} | ${c.FullName} | ${c.CifKh || '—'} | ${c.NationalId || '—'} | ${c.Phone || '—'} | ${status} |`);
  });
  if (filtered.length > MAX_DETAIL_CUSTOMERS) {
    lines.push('', '*(Truyền `tuKhoa` cụ thể là tên, mã CIF hoặc CCCD để đọc chi tiết 360° HĐTD, KUNN, TSĐB, thẻ và sổ tiết kiệm của khách hàng đó.)*');
  }
  return lines.join('\n');
}

export function dinhDangHoSo360(hoSo: HoSo360KhachHang, today: string): string {
  const { customer: c, creditContracts, kunns, paidPrincipal, overdueSchedules, collaterals, mortgages, cards, pledge } = hoSo;
  const ctx = buildCustomerContext({ creditContracts, kunns, paidPrincipal, overdueSchedules, today, pledge });

  const lines: string[] = [
    `### Hồ sơ 360°: ${c.FullName} (CIF: ${c.CifKh || '—'}${isCustomerArchived(c) ? ' — Đã lưu trữ' : ''})`,
  ];

  const infoParts = [
    c.NationalId ? `CCCD/CMND: ${c.NationalId}` : '',
    c.Phone ? `SĐT: ${c.Phone}` : '',
    c.Email ? `Email: ${c.Email}` : '',
    c.Address ? `Địa chỉ: ${c.Address}` : '',
    c.AccountNumber ? `STK: ${c.AccountNumber}` : '',
  ].filter(Boolean);
  if (infoParts.length > 0) lines.push(`- Thông tin: ${infoParts.join(' | ')}`);
  if (c.SpouseName || c.KhlqRelationship) {
    lines.push(`- Người liên quan (${c.KhlqRelationship || 'KHLQ'}): ${c.SpouseName || '—'}${c.SpouseNationalId ? ` | CCCD: ${c.SpouseNationalId}` : ''}${c.SpousePhone ? ` | SĐT: ${c.SpousePhone}` : ''}`);
  }
  if (c.MonthlyIncome || c.CreditRating || c.CicStatus) {
    const extra = [
      c.MonthlyIncome ? `Thu nhập/tháng: ${fmtMoney(c.MonthlyIncome)}` : '',
      c.CreditRating ? `Xếp hạng TD: ${c.CreditRating}` : '',
      c.CicStatus ? `CIC: ${c.CicStatus}` : '',
    ].filter(Boolean);
    lines.push(`- Đánh giá KH: ${extra.join(' | ')}`);
  }

  lines.push(
    `- **Tổng quan dư nợ:** Mức cấp **${fmtMoney(ctx.granted)}** | Dư nợ hiện hữu **${fmtMoney(ctx.outstanding)}** | Khả dụng **${fmtMoney(ctx.available)}** | Nhóm nợ **${ctx.debtGroup}**${ctx.maxOverdueDays > 0 ? ` (quá hạn ${ctx.maxOverdueDays} ngày)` : ''} | Khoản vay đang mở: **${ctx.activeKunnCount}**`,
  );

  if (creditContracts.length > 0) {
    lines.push('', `**Hợp đồng tín dụng (${creditContracts.length}):**`);
    creditContracts.forEach((cc) => {
      const amount = cc.ContractAmount ?? cc.ApprovalAmount ?? 0;
      const status = cc.IsClosed ? 'Đã đóng' : 'Đang hiệu lực';
      lines.push(`- **${cc.HdtdNumber}** (${cc.LoanMethod || '—'} | ${status}): ${fmtMoney(amount)} | Từ ${fmtDate(cc.ContractStartDate)} → ${fmtDate(cc.ContractEndDate)}${cc.LoanPurpose ? ` | Mục đích: ${cc.LoanPurpose}` : ''}`);
    });
  }

  if (kunns.length > 0) {
    lines.push('', `**Giấy nhận nợ / Khoản vay (${kunns.length}):**`);
    kunns.forEach((k) => {
      const bal = outstandingOf(k, paidPrincipal[k.Id] ?? null);
      const status = k.IsSettled ? 'Đã tất toán' : `Dư nợ ${fmtMoney(bal)}`;
      lines.push(`- **${k.ContractNumber}** (${status}): Giải ngân ${fmtMoney(k.LoanAmount ?? k.ContractAmount ?? 0)} | LS ${k.InterestRate ?? '—'}% | GN ${fmtDate(k.DisbursementDate)} → Đáo hạn ${fmtDate(k.KunnDueDate)} | Nhóm ${k.DebtGroup ?? 1}`);
    });
  }

  if (collaterals.length > 0) {
    lines.push('', `**Tài sản bảo đảm (${collaterals.length}):**`);
    collaterals.forEach((col) => {
      const exp = appraisalExpiryDate(col);
      lines.push(`- **${col.AssetCode || `TS#${col.Id}`}** (${col.AssetType || '—'}): Định giá ${fmtMoney(collateralValue(col))} | LTV ${getEffectiveLtv(col)}%${col.Address ? ` | ${col.Address}` : ''}${exp ? ` | Hết hạn ĐG ${fmtDate(exp)}` : ''}`);
    });
  }

  if (mortgages.length > 0) {
    lines.push('', `**Hợp đồng thế chấp (${mortgages.length}):**`);
    mortgages.forEach((m) => {
      const status = m.IsReleased ? `Đã giải chấp (${fmtDate(m.ReleasedDate)})` : 'Đang bảo đảm';
      lines.push(`- **${m.MortgageNumber}** (${status}) | Ký ${fmtDate(m.SignedDate)}${m.MaxSecuredAmount ? ` | Nghĩa vụ tối đa ${fmtMoney(m.MaxSecuredAmount)}` : ''}`);
    });
  }

  if (cards.length > 0) {
    lines.push('', `**Thẻ tín dụng (${cards.length}):**`);
    cards.forEach((card) => {
      lines.push(`- **${card.CardContractNumber}** (${card.IsClosed ? 'Đã đóng' : 'Đang mở'} | Chủ thẻ ${card.CardHolderSide}): Hạn mức ${fmtMoney(card.GrantedLimit)} | Sản phẩm: ${card.CardProducts || '—'}`);
    });
  }

  if (pledge.books.length > 0 || pledge.loans.length > 0) {
    lines.push('', `**Sổ tiết kiệm (${pledge.books.length}) & Vay cầm cố (${pledge.loans.length}):**`);
    pledge.books.forEach((b) => {
      lines.push(`- Sổ **${b.BookNumber}** (${b.IsClosed ? 'Đã tất toán' : 'Đang gửi'}): ${fmtMoney(savingsPrincipalVnd(b))} | LS ${b.InterestRate ?? '—'}% | Đáo hạn ${fmtDate(savingsMaturityDate(b))}`);
    });
    pledge.loans.forEach((l) => {
      const bal = outstandingPrincipal(l, pledge.repayments);
      lines.push(`- HĐ cầm cố **${l.ContractNumber}** (${l.IsClosed ? 'Đã đóng' : `Dư nợ ${fmtMoney(bal)}`}): Vay ${fmtMoney(l.Amount)} | Đáo hạn ${fmtDate(l.DueDate)}`);
    });
  }

  return lines.join('\n');
}

async function fetchDefault360(customer: Customer, today: string): Promise<HoSo360KhachHang> {
  const [creditContracts, kunns, collaterals, mortgages, cards, pledgeBundle, books] = await Promise.all([
    fetchCreditContractsByCustomerAPI(customer.Id),
    fetchContractsByCustomerAPI(customer.Id),
    fetchCollateralsByCustomerAPI(customer.Id),
    fetchMortgageContractsAPI(customer.Id),
    fetchCardContractsByCustomerAPI(customer.Id),
    fetchPledgeLoanBundleByCustomerAPI(customer.Id),
    fetchSavingsBooksByCustomerAPI(customer.Id),
  ]);
  const kunnIds = kunns.map((k) => k.Id);
  const [paidPrincipal, overdueSchedules] = await Promise.all([
    fetchPaidPrincipalForContractsAPI(kunnIds),
    fetchOverdueSchedulesAPI(kunnIds, today),
  ]);
  return {
    customer,
    creditContracts,
    kunns,
    paidPrincipal,
    overdueSchedules,
    collaterals,
    mortgages,
    cards,
    pledge: { ...pledgeBundle, books },
  };
}

export function taoCongCuKhachHang(deps: KhachHangToolDeps): ToolTable {
  const getToday = deps.today ?? todayIso;
  const getCustomers = deps.fetchCustomers ?? (() => fetchCustomersStrictAPI({ includeArchived: true }, getActiveOwnerScope()));
  const get360 = deps.fetchCustomer360 ?? fetchDefault360;

  return {
    [TEN_CONG_CU_KHACH_HANG]: async (args) => {
      if (!deps.canReadCustomers) {
        return {
          khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền module Tín dụng để xem tệp khách hàng.',
        };
      }
      const tuKhoa = typeof args.tuKhoa === 'string' ? args.tuKhoa.trim() : '';
      const trangSo = typeof args.trangSo === 'number' ? args.trangSo : 1;
      const allCustomers = await getCustomers();
      const { items: byStatus, label: statusLabel } = locTrangThai(allCustomers, args.trangThai);
      const kwNorm = normalizeSearch(tuKhoa);
      const matched = kwNorm ? byStatus.filter((c) => khopTuKhoa(c, kwNorm)) : byStatus;

      // Nếu người dùng truyền từ khóa rõ ràng khớp chính xác CIF/CCCD hoặc ra <= 3 KH -> đọc sâu 360°
      const exactCifOrId = kwNorm
        ? matched.filter((c) => normalizeSearch(c.CifKh || '') === kwNorm || normalizeSearch(c.NationalId || '') === kwNorm)
        : [];
      const detailTargets = exactCifOrId.length === 1 ? exactCifOrId : kwNorm && matched.length > 0 && matched.length <= MAX_DETAIL_CUSTOMERS ? matched : [];

      if (detailTargets.length > 0) {
        const today = getToday();
        const details = await Promise.all(detailTargets.map((c) => get360(c, today)));
        return {
          tongKhachHangHeThong: allCustomers.length,
          soLuongKhop: detailTargets.length,
          noiDung: details.map((d) => dinhDangHoSo360(d, today)).join('\n\n---\n\n'),
        };
      }

      return {
        tongKhachHangHeThong: allCustomers.length,
        soLuongKhop: matched.length,
        noiDung: dinhDangDanhSachKhachHang(allCustomers, matched, { tuKhoa, statusLabel, trangSo }),
      };
    },
  };
}
