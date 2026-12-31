import type { OfficialDoc, OfficialDocFilter } from '../../types/officialDoc';
import { foldSearch } from '../textFold';
import { OFFICIAL_CATEGORIES, categoryLabel } from '../officialDoc/categories';
import { searchOfficialDocs, countByCategory, type CategoryCounts } from '../api/officialDocApi';
import { fetchCustomersAPI } from '../api/customerApi';
import type { Customer } from '../../types';
import type { CorporateFinancialProfile } from '../../types/corporateFinancial';
import { formatFinancialProfile, getActiveLiveFinancialProfile, loadSavedFinancialProfile } from './financialContext';

export interface SystemContextData {
  officialDocs: OfficialDoc[];
  totalOfficialDocs: number;
  docsByCategory: CategoryCounts;
  customers: Customer[];
  totalCustomers: number;
  /** false khi câu hỏi không cần nên không tải: không được trình bày như "chưa có văn bản". */
  docsLoaded?: boolean;
  /** false khi câu hỏi không nhắc khách hàng nên không tải: không được trình bày như "chưa có khách hàng". */
  customersLoaded?: boolean;
  /**
   * Báo cáo tài chính doanh nghiệp đã lưu trên trình duyệt này: chuỗi dữ liệu; null = đã hỏi nhưng chưa lưu bản nào;
   * undefined = câu hỏi không liên quan tài chính nên không nạp.
   */
  financialProfile?: string | null;
}

const DEFAULT_DOC_FILTER: OfficialDocFilter = {
  search: '',
  category: 'all',
  status: 'all',
  issuedFrom: '',
  issuedTo: '',
};

export interface SystemContextOptions {
  /** Tải danh mục Văn thư. Chỉ cần khi câu hỏi liên quan văn bản. */
  includeDocs?: boolean;
  /** Tải danh sách khách hàng (nặng nhất). Chỉ bật khi câu hỏi nhắc tới khách hàng. */
  includeCustomers?: boolean;
  /** Nạp bản báo cáo tài chính doanh nghiệp đã lưu trên trình duyệt hoặc đang nhập trực tiếp. */
  includeFinancials?: boolean;
  /** Báo cáo tài chính doanh nghiệp đang mở/nhập trực tiếp trên màn hình. */
  liveFinancialProfile?: CorporateFinancialProfile | null;
}

const MAX_FORM_NAMES = 5;

/** Tệp của văn bản cho AI: số tệp gốc và tên các biểu mẫu (tối đa vài tên), để trả lời được "văn bản này có biểu mẫu nào". */
export function describeDocFiles(files: OfficialDoc['files'] | undefined): string {
  if (!files?.length) return 'Chưa có tệp';
  const originals = files.filter((f) => f.kind === 'goc').length;
  const forms = files.filter((f) => f.kind === 'bieu-mau');
  const parts: string[] = [];
  if (originals > 0) parts.push(`${originals} tệp gốc`);
  if (forms.length > 0) {
    const names = forms.slice(0, MAX_FORM_NAMES).map((f) => `"${f.name}"`).join(', ');
    const more = forms.length > MAX_FORM_NAMES ? ` và ${forms.length - MAX_FORM_NAMES} biểu mẫu khác` : '';
    parts.push(`${forms.length} biểu mẫu: ${names}${more}`);
  }
  return parts.join(', ');
}

export function mentionsDispatch(question: string, hasFocus = false): boolean {
  const q = foldSearch(question);
  if (/\b(van thu|cong van|van ban|thong bao|quyet dinh|quy dinh|quy che|to trinh|chi thi|bieu mau|so hieu|ban hanh|vb|qd)\b/.test(q) ||
      /(?:^|\s)\d{3,}\s*[-/]\s*(?:\d|[a-z])|\btb\s*\d/i.test(question)) return true;
  if (/\b(goc lai|tinh lai|tinh tien|tra no|tra gop|lai suat binh quan|lai suat trung binh|hang thang|moi thang|danh muc cua toi)\b/.test(q) || /\d\s*%/.test(question)) return false;
  if (hasFocus && /\b(dieu khoan|dieu \d+|khoan \d+|phu luc|ap dung|hieu luc|tom tat|noi dung|trich dan|trang \d+|dieu kien|muc \d+)\b/.test(q)) return true;
  return /\b(bang lai suat|bieu lai suat|tra cuu lai suat|chuong trinh (cho vay|tin dung|uu dai)|hop dong mau|tra cuu hop dong|huong dan nghiep vu)\b/.test(q) ||
    /^(lai suat|ls) cho vay (ngan|trung|dai) han( hien nay| hien hanh)?[?.!]*$/.test(q);
}

/** Câu hỏi có nhắc tới khách hàng, để quyết định có tải danh sách khách hàng cho AI hay không. */
export function mentionsCustomers(question: string): boolean {
  // \b của JS không coi chữ có dấu là chữ: "không" sẽ khớp nhầm "kh"; dùng ranh giới theo chữ cái Unicode
  return /khách hàng|khach hang|(^|[^\p{L}])kh($|[^\p{L}])|cif|người vay|nguoi vay|cccd|khdn|khcn/iu.test(question);
}

/** Câu hỏi nhắc tới Trung tâm báo cáo (/reports), theo dõi đến hạn, danh mục đang vay hoặc KQKD đơn vị. */
export function mentionsReports(question: string): boolean {
  if (/\b(tham hut|thieu hut|hut ke hoach|dang hut|con thieu bao nhieu|tang giam|dang giam|dang tang|so voi thang|so voi ky|no xau|no nhom|chuyen nhom|trich lap|thu no|giai ngan|thu chi|lai suat binh quan|kpi)\b/.test(foldSearch(question))) return true;
  return /\/(tools\/|hub\/)?reports\b|trung tâm báo cáo|trung tam bao cao|(^|[^\p{L}])(reports|kqkd)($|[^\p{L}])|theo dõi đến hạn|theo doi den han|danh mục đang vay|danh muc dang vay|danh mục & tổng hợp|kỳ due|ky due|kunn đến hạn|hđtd đến hạn|hdtd den han|định giá tsbđ|dinh gia tsbd|dư nợ|du no|huy động|huy dong|kết quả kinh doanh|ket qua kinh doanh|(^|[^\p{L}])báo cáo($|[^\p{L}])/iu.test(
    question
  );
}

/** Câu hỏi nhắc tới dữ liệu vận hành theo tài khoản (tệp KH, khoản vay, HĐTD, TSĐB, thẻ, KPI, tiến độ) không nên dùng cache dùng chung. */
export function mentionsAccountData(question: string): boolean {
  return /tệp khách|tep khach|hồ sơ|ho so|khoản vay|khoan vay|(^|[^\p{L}])(kunn|hdtd|hđtd|tsbd|tsđb|hdtc|hđtc|kpi|team|stk)($|[^\p{L}])|tài sản bảo đảm|tai san bao dam|hợp đồng thế chấp|hop dong the chap|thẻ tín dụng|the tin dung|sổ tiết kiệm|so tiet kiem|cầm cố|cam co|tiến độ|tien do|giải ngân|giai ngan/iu.test(
    question
  );
}

/**
 * Thu thập dữ liệu nghiệp vụ thời gian thực của hệ thống CustomerManager cho AI.
 * Các nguồn tải song song; nguồn nào lỗi thì bỏ qua riêng nguồn đó.
 */
export async function fetchSystemContextData(options: SystemContextOptions = {}): Promise<SystemContextData> {
  const { includeDocs = true, includeCustomers = true, includeFinancials = false, liveFinancialProfile } = options;

  const [docsRes, customers] = await Promise.all([
    includeDocs
      ? Promise.all([searchOfficialDocs(DEFAULT_DOC_FILTER, 1), countByCategory(DEFAULT_DOC_FILTER)]).catch((err) => {
        console.warn('Không thể nạp danh sách văn thư cho AI context:', err);
        return null;
      })
      : Promise.resolve(null),
    includeCustomers ? fetchCustomersAPI().catch(() => [] as Customer[]) : Promise.resolve([] as Customer[]),
  ]);

  const officialDocs: OfficialDoc[] = docsRes?.[0].docs ?? [];
  const docsByCategory: CategoryCounts = docsRes?.[1] ?? { all: 0, 'van-ban': 0, 'hop-dong': 0, 'cong-van': 0, khac: 0 };

  const effectiveLive = liveFinancialProfile ?? getActiveLiveFinancialProfile();
  const shouldIncludeFinancials = includeFinancials || Boolean(effectiveLive);

  return {
    officialDocs,
    totalOfficialDocs: docsByCategory.all || officialDocs.length,
    docsByCategory,
    customers,
    totalCustomers: customers.length,
    docsLoaded: includeDocs && docsRes !== null,
    customersLoaded: includeCustomers,
    financialProfile: shouldIncludeFinancials ? readFinancialProfile(effectiveLive) : undefined,
  };
}

function readFinancialProfile(liveProfile?: CorporateFinancialProfile | null): string | null {
  const profile = liveProfile ?? getActiveLiveFinancialProfile() ?? loadSavedFinancialProfile();
  return profile ? formatFinancialProfile(profile) : null;
}

/**
 * Định dạng dữ liệu hệ thống thành chuỗi văn bản Markdown làm System Context cho Gemini AI
 */
export function formatSystemContextPrompt(data: SystemContextData): string {
  const lines: string[] = [];

  lines.push('=== [DỮ LIỆU NỘI BỘ HỆ THỐNG CUSTOMERMANAGER] ===');
  lines.push('(Chỉ gồm phần dữ liệu cần cho câu hỏi này; phần không có ở đây là chưa được tải, không có nghĩa hệ thống trống.)');
  lines.push('');

  if (data.docsLoaded !== false) {
  lines.push(`## 1. PHÂN HỆ VĂN THƯ (Tổng cộng: ${data.totalOfficialDocs} văn bản):`);
  if (data.totalOfficialDocs === 0) {
    lines.push('- Hiện chưa có văn bản nào được lưu trữ.');
  } else {
    lines.push('Phân loại theo danh mục:');
    OFFICIAL_CATEGORIES.forEach((c) => {
      const count = data.docsByCategory[c.id] || 0;
      lines.push(`- ${c.label}: ${count} văn bản`);
    });

    lines.push('\nDanh mục các văn bản hiện có:');
    data.officialDocs.forEach((doc, idx) => {
      const catText = categoryLabel(doc.category);
      const docNum = doc.docNumber ? `Số hiệu: "${doc.docNumber}"` : 'Chưa có số hiệu';
      const issued = doc.issuedDate ? `Ngày ban hành: ${doc.issuedDate}` : '';
      const filesCount = describeDocFiles(doc.files);

      const meta = [docNum, `Mục: ${catText}`, issued, filesCount].filter(Boolean).join(' | ');
      lines.push(`${idx + 1}. "${doc.title}" [${meta}]`);
    });
  }
  lines.push('');
  }

  if (data.customersLoaded !== false) {
  lines.push(`## 2. PHÂN HỆ KHÁCH HÀNG (Tổng cộng: ${data.totalCustomers} khách hàng thật trong phạm vi hiện tại):`);
  if (data.totalCustomers === 0) {
    lines.push('- Danh sách khách hàng hiện đang trống.');
  } else {
    const previewList = data.customers.slice(0, 50);
    previewList.forEach((c, idx) => {
      const cifStr = c.CifKh ? `CIF: ${c.CifKh}` : '';
      const ccStr = c.NationalId ? `CCCD: ${c.NationalId}` : '';
      const phStr = c.Phone ? `SĐT: ${c.Phone}` : '';
      const info = [cifStr, ccStr, phStr].filter(Boolean).join(', ');
      lines.push(`${idx + 1}. ${c.FullName} (${info || 'Chưa có thông tin định danh'})`);
    });
    if (data.totalCustomers > 50) {
      lines.push(`... và ${data.totalCustomers - 50} khách hàng khác.`);
    }
    lines.push('- Lưu ý: Danh sách trên chỉ tóm tắt tên/CIF/CCCD/SĐT. Để tra cứu chi tiết khoản vay, HĐTD, dư nợ, TSĐB, thẻ hoặc tìm KH khác, dùng công cụ traCuuKhachHang.');
  }
  }

  // 3. BÁO CÁO TÀI CHÍNH DOANH NGHIỆP
  if (data.financialProfile !== undefined) {
    lines.push('');
    lines.push('## 3. BÁO CÁO TÀI CHÍNH DOANH NGHIỆP (số liệu đang mở/nhập trực tiếp trên màn hình hoặc đã lưu):');
    lines.push(
      data.financialProfile ??
        '- Chưa có bản báo cáo tài chính nào được lưu trên trình duyệt này. Nếu cần phân tích số liệu, nhờ người dùng gửi tệp PDF, ảnh hoặc Excel của báo cáo, hoặc nhập và lưu bản nháp ở màn Báo cáo tài chính doanh nghiệp.'
    );
  }
  lines.push('=== [HẾT DỮ LIỆU HỆ THỐNG] ===');

  return lines.join('\n');
}

/**
 * Trả lời trực tiếp các câu hỏi tra cứu dữ liệu hệ thống (dùng khi offline hoặc fallback)
 */
export function buildDirectSystemDataResponse(query: string, data: SystemContextData): string | null {
  const q = query.toLowerCase().trim();
  if (data.docsLoaded === false) return null;

  // Kiểm tra câu hỏi về số lượng / danh sách văn thư
  const isAskingDispatches =
    q.includes('văn thư') ||
    q.includes('công văn') ||
    q.includes('văn bản') ||
    q.includes('hợp đồng') ||
    q.includes('tờ trình');

  const isAskingCount =
    q.includes('bao nhiêu') ||
    q.includes('có mấy') ||
    q.includes('thống kê') ||
    q.includes('danh sách') ||
    q.includes('liệt kê') ||
    q.includes('hiện có') ||
    q.includes('tổng số');

  if (isAskingDispatches && isAskingCount) {
    if (data.totalOfficialDocs === 0) {
      return 'Hiện tại trong hệ thống chưa có văn bản nào.';
    }

    let response = `Hiện tại trong hệ thống đang quản lý tổng cộng **${data.totalOfficialDocs} văn bản**.\n\n`;

    response += `| STT | Danh mục | Số lượng |\n| :---: | :--- | :---: |\n`;
    OFFICIAL_CATEGORIES.forEach((c, idx) => {
      const count = data.docsByCategory[c.id] || 0;
      response += `| ${idx + 1} | **${c.label}** | **${count}** |\n`;
    });

    if (data.officialDocs.length > 0) {
      response += `\n| STT | Số hiệu | Tiêu đề | Danh mục | Ngày ban hành | Số tệp |\n`;
      response += `| :---: | :--- | :--- | :--- | :---: | :---: |\n`;

      data.officialDocs.forEach((doc, idx) => {
        const cat = categoryLabel(doc.category);
        const num = doc.docNumber || '-';
        const title = doc.title || '-';
        const date = doc.issuedDate || '-';
        const files = doc.files?.length || 0;
        response += `| ${idx + 1} | ${num} | ${title} | ${cat} | ${date} | ${files} |\n`;
      });
    }

    return response;
  }

  // Kiểm tra câu hỏi về số lượng / danh sách khách hàng
  const isAskingCustomers =
    q.includes('khách hàng') ||
    q.includes('cif') ||
    q.includes('người vay') ||
    q.includes('danh sách kh');

  if (isAskingCustomers && isAskingCount) {
    if (data.totalCustomers === 0) {
      return 'Hiện tại trong hệ thống chưa có khách hàng nào.';
    }

    let response = `Hiện tại trong hệ thống đang quản lý tổng cộng **${data.totalCustomers} khách hàng**.\n\n`;
    response += `| STT | Họ và tên | Mã CIF | CCCD / ĐKKD | Số điện thoại |\n`;
    response += `| :---: | :--- | :---: | :---: | :---: |\n`;

    data.customers.slice(0, 20).forEach((c, idx) => {
      response += `| ${idx + 1} | **${c.FullName}** | ${c.CifKh || '-'} | ${c.NationalId || '-'} | ${c.Phone || '-'} |\n`;
    });

    if (data.totalCustomers > 20) {
      response += `\n*(Và còn ${data.totalCustomers - 20} khách hàng khác)*\n`;
    }

    return response;
  }

  return null;
}
