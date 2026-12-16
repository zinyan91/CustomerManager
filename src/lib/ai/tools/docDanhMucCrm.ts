import { computeItemRow } from '../../inventory';
import { fetchAllCreditContractsAPI } from '../../api/creditContractApi';
import { fetchContractsStrictAPI } from '../../api/loanContractApi';
import { fetchCollateralsStrictAPI } from '../../api/collateralApi';
import { fetchMortgageContractsAPI } from '../../api/mortgageContractApi';
import { fetchAllSavingsBooksAPI } from '../../api/savingsBookApi';
import { fetchBlogPostsAPI } from '../../api/blogApi';
import { fetchCardContractsStrictAPI } from '../../api/cardContractApi';
import { fetchQuizQuestionsAPI } from '../../api/quizBankApi';
import { fetchTransferHistory } from '../../api/customerTransferApi';
import { fetchAiInventoryCatalog, fetchAiInvoiceCatalog, fetchAiPurchaseCatalog } from '../../api/aiInventoryReadApi';
import { canOpenScreen, type ModuleId } from '../../modules';
import type { ScreenId } from '../../navigation';
import { isAdminRole } from '../../permissions';
import { normalizeSearch } from '../../officialDoc/normalize';
import { ROUTE_OF } from '../../routes';
import type { ToolTable } from '../toolLoop';

const SOURCES = {
  'credit-contracts': async () => (await fetchAllCreditContractsAPI()).map((row) => ({
    soHopDong: row.HdtdNumber, khachHangId: row.CustomerId, soTienHopDong: row.ContractAmount,
    ngayBatDau: row.ContractStartDate, ngayHetHan: row.ContractEndDate, daDong: row.IsClosed,
  })),
  loans: async () => (await fetchContractsStrictAPI()).map((row) => ({
    soKhoanVay: row.ContractNumber, khachHang: row.customer?.FullName, khachHangId: row.CustomerId,
    soTienVay: row.LoanAmount, duNoLuuTrenHoSo: row.CurrentBalance, ngayDenHan: row.KunnDueDate, nhomNoLuuTrenHoSo: row.DebtGroup,
  })),
  collaterals: async () => (await fetchCollateralsStrictAPI()).map((row) => ({
    maTaiSan: row.AssetCode, khachHangId: row.CustomerId, loaiTaiSan: row.AssetType,
    giaTriThamDinh: row.AppraisedValue, ngayHetHanThamDinh: row.AppraisalExpiryDate,
  })),
  'mortgage-contracts': async () => (await fetchMortgageContractsAPI()).map((row) => ({
    soHopDong: row.MortgageNumber, khachHangId: row.CustomerId, ngayKy: row.SignedDate,
    mucBaoDamToiDa: row.MaxSecuredAmount, daGiaiChap: row.IsReleased,
  })),
  'savings-pledge': async () => (await fetchAllSavingsBooksAPI()).map((row) => ({
    soSo: row.BookNumber, khachHangId: row.CustomerId, soTien: row.Amount, loaiTien: row.Currency,
    ngayMo: row.OpenDate, ngayDaoHan: row.MaturityDate, daTatToan: row.IsClosed,
  })),
  blog: async () => (await fetchBlogPostsAPI()).map((row) => ({
    tieuDe: row.title, chuDe: row.category, tomTat: row.summary.slice(0, 450), capNhatLuc: row.updatedAt,
  })),
  'credit-cards': async () => (await fetchCardContractsStrictAPI()).map((row) => ({
    soHopDong: row.CardContractNumber, khachHangId: row.CustomerId, sanPham: row.CardProducts,
    hanMuc: row.GrantedLimit, ngayPhatHanh: row.IssueDate, ngayHetHan: row.ExpiryDate, daDong: row.IsClosed,
  })),
  inventory: async () => (await fetchAiInventoryCatalog()).map(row => ({
    categoryName: row.CategoryName,
    ...computeItemRow({
      id: String(row.Id), code: String(row.Code), name: String(row.Name), unit: String(row.Unit),
      unitPrice: Number(row.UnitPrice), beginningQty: Number(row.BeginningQty),
      importQty: Number(row.ImportQty), exportQty: Number(row.ExportQty),
    }),
  })),
  'purchase-statement': fetchAiPurchaseCatalog,
  'retail-invoice': fetchAiInvoiceCatalog,
  'quiz-bank': async () => (await fetchQuizQuestionsAPI()).map((row) => ({
    id: row.Id, chuDe: row.Topic, cauHoi: row.QuestionText, luaChon: row.Options,
    dapAn: row.CorrectAnswers, nguon: row.Sources,
  })),
} satisfies Partial<Record<ScreenId, () => Promise<unknown[]>>>;

type CatalogSource = keyof typeof SOURCES;
type Source = CatalogSource | 'customer-transfer';
const TOOL_NAME = 'docDanhMucCrm';

export function taoCongCuDanhMucCrm(allowed: readonly ModuleId[], disabled: readonly string[] = [], role?: string | null, inventoryOnly = false) {
  const enabled: Source[] = (Object.keys(SOURCES) as CatalogSource[]).filter((source) => (!inventoryOnly || source === 'inventory') && canOpenScreen(allowed, source, disabled));
  if (!inventoryOnly && isAdminRole(role)) enabled.push('customer-transfer');
  if (!enabled.length) return undefined;

  const handlers: ToolTable = {
    [TOOL_NAME]: async (args) => {
      const source = enabled.find((id) => id === args.phanHe);
      if (!source) throw new Error('Phân hệ nằm ngoài phạm vi tra cứu của tài khoản này.');
      const rows = source === 'customer-transfer'
        ? (await fetchTransferHistory()).map(({ id, customerCount, transferredAt }) => ({ id, soHoSo: customerCount, thoiDiem: transferredAt }))
        : await SOURCES[source]();
      const query = typeof args.tuKhoa === 'string' ? normalizeSearch(args.tuKhoa.trim()) : '';
      const matched = query ? rows.filter((row) => normalizeSearch(Object.values(row).join(' ')).includes(query)) : rows;
      const page = typeof args.trang === 'number' && Number.isSafeInteger(args.trang) && args.trang > 0 ? args.trang : 1;
      const offset = (page - 1) * 12;
      return { nguon: source === 'customer-transfer' ? '/admin/transfer' : ROUTE_OF[source],
        ...(source === 'inventory' ? {
          tongGiaTriTon: matched.reduce((sum, row) => sum + ('endingValue' in row ? Number(row.endingValue) : 0), 0),
        } : {}),
        soKetQua: matched.length, trang: page, duLieu: matched.slice(offset, offset + 12),
        ...(source === 'customer-transfer' ? { phamVi: 'Tối đa 50 lượt chuyển gần nhất' } : {}),
      };
    },
  };
  return {
    declaration: {
      name: TOOL_NAME,
      description: 'Đọc danh mục CRM theo quyền và phạm vi hồ sơ đang chọn. Dùng cho số lượng, danh sách và tìm theo mã. Với số liệu báo cáo theo kỳ, dùng công cụ báo cáo chuyên dụng.'
        + (enabled.includes('inventory') ? ' Hỏi hàng tồn kho, nhập xuất tồn hoặc giá trị kho thì gọi phanHe=inventory. Lọc theo nhóm, mã hoặc tên hàng. endingQty và endingValue là tồn cuối. tongGiaTriTon tính tất cả trang đã lọc.' : ''),
      parameters: {
        type: 'OBJECT',
        required: ['phanHe'],
        properties: {
          phanHe: { type: 'STRING', enum: enabled },
          tuKhoa: { type: 'STRING', description: 'Tên hoặc mã cần tìm, bỏ trống để lấy danh sách.' },
          trang: { type: 'INTEGER', description: 'Trang kết quả, bắt đầu từ 1.' },
        },
      },
    },
    handlers,
  };
}
