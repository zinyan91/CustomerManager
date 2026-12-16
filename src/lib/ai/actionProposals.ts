import { matchIntake, missingFields } from './customerIntake';
import { saveAiCustomer } from '../api/aiCustomerApi';
import { inventoryProposal, stockValidationError } from './inventoryProposal';
import { fetchAiInventoryCatalog } from '../api/aiInventoryReadApi';
import { saveAiInventory } from '../api/aiInventoryWriteApi';
import type { Collateral, Customer, PostLoanControlRecord } from '../../types';
import type { AiProposalField, AiWriteProposal, AiWriteTarget } from '../../types/ai';
import type { BlogPost, BlogPostDraft } from '../blog/types';
import { CASE_TYPES, LOAN_TERMS, PROGRESS_STAGES, type LoanProgressEntry, type LoanProgressInput } from '../../types/loanProgress';
import { createBlogPostAPI, fetchBlogPostsAPI, updateBlogPostAPI } from '../api/blogApi';
import { fetchCollateralsByCustomerAPI, saveCollateralAPI } from '../api/collateralApi';
import { fetchCustomersStrictAPI } from '../api/customerApi';
import { fetchProgress, saveProgress } from '../api/loanProgressApi';
import { savePostLoanControlRecordAPI } from '../api/postLoanApi';
import { fetchOwnTeamMembership, fetchTeams } from '../api/teamApi';
import { appraisalExpiryDate, defaultLtvForAssetType } from '../collateralMath';
import { matchCollateralAssetType } from '../collateralAssetOptions';
import { validateProgress } from '../loanProgress';
import { normalizeSearch } from '../officialDoc/normalize';
import { getActiveOwnerScope } from '../ownerScopeStore';
import { foldSearch } from '../textFold';
import { todayIso } from '../utils';

export interface WritePermissions {
  canWriteCustomers: boolean;
  canWriteCollaterals: boolean;
  canWriteLoanProgress: boolean;
  canWritePostLoan: boolean;
  canWriteInventory?: boolean;
  canWriteBlog: boolean;
  userId?: string | null;
  userDisplayName?: string | null;
}

export interface WriteProposalDeps {
  today?: () => string;
  fetchCustomers?: () => Promise<Customer[]>;
  fetchCollateralsByCustomer?: (customerId: number) => Promise<Collateral[]>;
  fetchTeams?: typeof fetchTeams;
  fetchOwnTeamMembership?: typeof fetchOwnTeamMembership;
  fetchProgress?: typeof fetchProgress;
  fetchInventory?: typeof fetchAiInventoryCatalog;
  fetchBlogPosts?: () => Promise<BlogPost[]>;
}

export interface ExecuteProposalDeps {
  fetchCustomers?: () => Promise<Customer[]>;
  saveInventory?: typeof saveAiInventory;
  saveCustomer?: typeof saveAiCustomer;
  saveCollateral?: (c: Partial<Collateral>) => Promise<Collateral>;
  saveProgress?: (input: LoanProgressInput, existing?: LoanProgressEntry) => Promise<LoanProgressEntry>;
  savePostLoan?: (rec: Partial<PostLoanControlRecord>) => Promise<PostLoanControlRecord>;
  createBlogPost?: (draft: BlogPostDraft, authorName: string) => Promise<BlogPost>;
  updateBlogPost?: (id: string, draft: BlogPostDraft) => Promise<BlogPost>;
}

const TARGET_LABELS: Record<AiWriteTarget, string> = {
  'khach-hang': 'Khách hàng',
  'tai-san-bao-dam': 'Tài sản bảo đảm',
  'tien-do-ho-so': 'Tiến độ hồ sơ',
  'kiem-soat-sau-vay': 'Kiểm soát sau vay',
  'hang-ton-kho': 'Hàng tồn kho',
  'blog-nghiep-vu': 'Blog nghiệp vụ',
};

function cleanStr(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.trim();
  return s ? s : undefined;
}

function cleanNum(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim()) {
    const normalized = v.trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const n = Number(normalized);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function makeProposalId(target: AiWriteTarget): string {
  return `act_${target}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function findTargetCustomer(
  customers: readonly Customer[],
  opts: { customerId?: number; cif?: string; cccd?: string; tenKhachHang?: string }
): { customer: Customer | null; ambiguous: boolean } {
  if (opts.customerId !== undefined) {
    const byId = customers.find((c) => c.Id === opts.customerId) ?? null;
    if (byId) return { customer: byId, ambiguous: false };
  }
  if (opts.cif) {
    const cifNorm = normalizeSearch(opts.cif);
    const byCif = customers.filter((c) => normalizeSearch(c.CifKh || '') === cifNorm);
    if (byCif.length === 1) return { customer: byCif[0], ambiguous: false };
    if (byCif.length > 1) return { customer: null, ambiguous: true };
  }
  if (opts.cccd) {
    const idNorm = normalizeSearch(opts.cccd);
    const byCccd = customers.filter((c) => normalizeSearch(c.NationalId || '') === idNorm);
    if (byCccd.length === 1) return { customer: byCccd[0], ambiguous: false };
    if (byCccd.length > 1) return { customer: null, ambiguous: true };
  }
  if (opts.tenKhachHang) {
    const nameNorm = foldSearch(opts.tenKhachHang);
    const exact = customers.filter((c) => foldSearch(c.FullName) === nameNorm);
    if (exact.length === 1) return { customer: exact[0], ambiguous: false };
    if (exact.length > 1) return { customer: null, ambiguous: true };
    const partial = customers.filter((c) => foldSearch(c.FullName).includes(nameNorm));
    if (partial.length === 1) return { customer: partial[0], ambiguous: false };
    if (partial.length > 1) return { customer: null, ambiguous: true };
  }
  return { customer: null, ambiguous: false };
}

function normalizeTarget(raw: unknown): AiWriteTarget | null {
  const s = foldSearch(typeof raw === 'string' ? raw : '');
  if (s === 'khach-hang' || s === 'khach hang') return 'khach-hang';
  if (s === 'tai-san-bao-dam' || s === 'tai san bao dam' || s === 'tsbd') return 'tai-san-bao-dam';
  if (s === 'tien-do-ho-so' || s === 'tien do ho so' || s === 'tien do') return 'tien-do-ho-so';
  if (s === 'kiem-soat-sau-vay' || s === 'kiem soat sau vay' || s === 'sau vay') return 'kiem-soat-sau-vay';
  if (['hang-ton-kho', 'hang ton kho', 'inventory'].includes(s)) return 'hang-ton-kho';
  if (s === 'blog-nghiep-vu' || s === 'blog nghiep vu' || s === 'blog') return 'blog-nghiep-vu';
  return null;
}

export async function prepareWriteProposal(
  args: Record<string, unknown>,
  perms: WritePermissions,
  deps: WriteProposalDeps = {}
): Promise<{ proposal: AiWriteProposal } | { error: string }> {
  const target = normalizeTarget(args.loaiDuLieu);
  if (!target) {
    return {
      error:
        'Loại dữ liệu chưa hợp lệ. Chỉ hỗ trợ: khach-hang, tai-san-bao-dam, tien-do-ho-so, kiem-soat-sau-vay, hang-ton-kho, blog-nghiep-vu.',
    };
  }

  if (target === 'hang-ton-kho') {
    if (!perms.canWriteInventory) return { error: 'Tài khoản không có quyền cập nhật kho.' };
    return inventoryProposal(args, await (deps.fetchInventory ?? fetchAiInventoryCatalog)(), makeProposalId(target));
  }

  const getToday = deps.today ?? todayIso;
  const getCustomers = deps.fetchCustomers ?? (() => fetchCustomersStrictAPI({ includeArchived: true }, getActiveOwnerScope()));
  const getCollaterals = deps.fetchCollateralsByCustomer ?? fetchCollateralsByCustomerAPI;
  const getTeams = deps.fetchTeams ?? fetchTeams;
  const getOwnMembership = deps.fetchOwnTeamMembership ?? fetchOwnTeamMembership;
  const getProgress = deps.fetchProgress ?? fetchProgress;
  const getBlogPosts = deps.fetchBlogPosts ?? fetchBlogPostsAPI;

  if (target === 'khach-hang') {
    if (!perms.canWriteCustomers) {
      return { error: 'Tài khoản hiện tại không có quyền module Tín dụng để tạo/sửa khách hàng.' };
    }
    const customers = await getCustomers();
    const customerId = cleanNum(args.customerId);
    const cif = cleanStr(args.cif);
    const hoTen = cleanStr(args.hoTen) ?? cleanStr(args.tenKhachHang);
    const match = matchIntake(customers, { Id: customerId, CifKh: cif, FullName: hoTen, NationalId: cleanStr(args.cccd) });
    if (match.error) return { error: match.error };
    const existing = match.customer;
    const mode = existing ? 'update' : 'create';
    let payload: Partial<Customer> = existing
      ? { Id: existing.Id, FullName: existing.FullName, CifKh: cif }
      : { CifKh: cif ?? '', FullName: hoTen, MaritalStatus: cleanStr(args.tinhTrangHonNhan) ?? '' };

    const assignStr = (argKey: string, col: keyof Customer) => {
      const val = cleanStr(args[argKey]);
      if (val !== undefined) (payload as Record<string, unknown>)[col] = val;
    };
    assignStr('cccd', 'NationalId');
    assignStr('ngayCapCccd', 'IdCardIssueDate');
    assignStr('noiCapCccd', 'IdCardIssuePlace');
    assignStr('dienThoai', 'Phone');
    assignStr('email', 'Email');
    assignStr('diaChi', 'Address');
    assignStr('soTaiKhoan', 'AccountNumber');
    assignStr('tinhTrangHonNhan', 'MaritalStatus');
    assignStr('tenNguoiLienQuan', 'SpouseName');
    assignStr('cccdNguoiLienQuan', 'SpouseNationalId');
    assignStr('dienThoaiNguoiLienQuan', 'SpousePhone');
    assignStr('quanHeLienQuan', 'KhlqRelationship');
    assignStr('xepHangTinDung', 'CreditRating');
    assignStr('trangThaiCic', 'CicStatus');

    const thuNhap = cleanNum(args.thuNhapThang);
    if (thuNhap !== undefined) payload.MonthlyIncome = thuNhap;

    if (existing) {
      const changes = missingFields(payload, existing);
      if (!Object.keys(changes).length) return { error: 'Không có trường trống cần bổ sung.' };
      payload = { Id: existing.Id, FullName: existing.FullName, ...changes };
    }

    const fieldSpecs: Array<{ key: keyof Customer; label: string; inputType?: 'text' | 'number'; editable?: boolean }> = [
      { key: 'CifKh', label: 'Mã CIF', editable: true },
      { key: 'FullName', label: 'Họ và tên', editable: true },
      { key: 'NationalId', label: 'CCCD/CMND', editable: true },
      { key: 'Phone', label: 'Số điện thoại', editable: true },
      { key: 'Email', label: 'Email', editable: true },
      { key: 'Address', label: 'Địa chỉ', editable: true },
      { key: 'AccountNumber', label: 'Số tài khoản', editable: true },
      { key: 'MaritalStatus', label: 'Tình trạng hôn nhân', editable: true },
      { key: 'SpouseName', label: 'Người liên quan (KHLQ)', editable: true },
      { key: 'MonthlyIncome', label: 'Thu nhập/tháng (VNĐ)', inputType: 'number', editable: true },
      { key: 'CreditRating', label: 'Xếp hạng tín dụng', editable: true },
      { key: 'CicStatus', label: 'Trạng thái CIC', editable: true },
    ];

    const fields: AiProposalField[] = [];
    for (const spec of fieldSpecs) {
      const nextVal = (payload as Record<string, unknown>)[spec.key];
      if (nextVal === undefined || nextVal === null) continue;
      const prevVal = existing ? (existing as unknown as Record<string, unknown>)[spec.key] : undefined;
      fields.push({
        key: String(spec.key),
        label: spec.label,
        value: String(nextVal),
        previousValue: prevVal !== undefined && prevVal !== null ? String(prevVal) : undefined,
        editable: spec.key === 'FullName' && existing ? false : spec.editable,
        inputType: spec.inputType ?? 'text',
      });
    }

    return {
      proposal: {
        id: makeProposalId(target),
        target,
        targetLabel: TARGET_LABELS[target],
        mode,
        title: `${mode === 'create' ? 'Tạo khách hàng mới' : 'Cập nhật khách hàng'}: ${payload.FullName}${payload.CifKh ? ' (' + payload.CifKh + ')' : ''}`,
        fields,
        payload: payload as Record<string, unknown>,
        status: 'pending',
        summary: null,
        error: null,
        createdAt: new Date().toISOString(),
      },
    };
  }

  if (target === 'tai-san-bao-dam') {
    if (!perms.canWriteCollaterals) {
      return { error: 'Tài khoản hiện tại không có quyền module Tín dụng để tạo/sửa tài sản bảo đảm.' };
    }
    const customers = await getCustomers();
    const match = findTargetCustomer(customers, {
      customerId: cleanNum(args.customerId),
      cif: cleanStr(args.cif),
      cccd: cleanStr(args.cccd),
      tenKhachHang: cleanStr(args.tenKhachHang),
    });
    if (match.ambiguous) {
      return { error: 'Tìm thấy nhiều khách hàng khớp tên, vui lòng cung cấp mã CIF hoặc CCCD của chủ tài sản.' };
    }
    if (!match.customer) {
      return { error: 'Không tìm thấy khách hàng chủ sở hữu tài sản trong phạm vi hiện tại. Cần nêu rõ mã CIF hoặc tên khách hàng.' };
    }

    const owner = match.customer;
    const existingList = await getCollaterals(owner.Id);
    const collateralId = cleanNum(args.collateralId);
    const maTaiSan = cleanStr(args.maTaiSan);
    const existing =
      (collateralId !== undefined ? existingList.find((c) => c.Id === collateralId) : undefined) ??
      (maTaiSan ? existingList.find((c) => normalizeSearch(c.AssetCode || '') === normalizeSearch(maTaiSan)) : undefined) ??
      null;

    const mode: 'create' | 'update' = existing ? 'update' : 'create';
    const rawType = cleanStr(args.loaiTaiSan);
    const assetType = (rawType && matchCollateralAssetType(rawType)) || existing?.AssetType || '';
    const appraisedValue = cleanNum(args.giaTriDinhGia) ?? existing?.AppraisedValue;
    const rawLtv = cleanNum(args.tyLeLtv);
    const ltvPercent =
      rawLtv !== undefined
        ? rawLtv
        : existing?.AssetType === assetType && existing?.LtvPercent !== undefined && existing.LtvPercent !== null
          ? existing.LtvPercent
          : defaultLtvForAssetType(assetType);
    const appraisalDate = cleanStr(args.ngayDinhGia) ?? existing?.AppraisalDate ?? undefined;
    const appraisalTenor = cleanNum(args.kyHanDinhGiaThang) ?? existing?.AppraisalTenorMonths ?? 12;
    const address = cleanStr(args.diaChiTaiSan) ?? cleanStr(args.diaChi) ?? existing?.Address ?? undefined;
    const newAddress = cleanStr(args.diaChiMoi) ?? existing?.NewAddress ?? undefined;
    const computedExpiry = appraisalDate ? appraisalExpiryDate({ AppraisalDate: appraisalDate, AppraisalTenorMonths: appraisalTenor ?? null }) : null;

    if (mode === 'create' && appraisedValue === undefined) {
      return { error: 'Để thêm tài sản bảo đảm mới cần có giá trị định giá (`giaTriDinhGia`).' };
    }

    const payload: Partial<Collateral> = {
      ...(existing ? { Id: existing.Id } : {}),
      CustomerId: owner.Id,
      AssetCode: maTaiSan ?? existing?.AssetCode ?? null,
      AssetType: assetType,
      ...(appraisedValue !== undefined ? { AppraisedValue: appraisedValue } : {}),
      LtvPercent: ltvPercent,
      ...(address !== undefined ? { Address: address } : {}),
      ...(newAddress !== undefined ? { NewAddress: newAddress } : {}),
      ...(appraisalDate !== undefined ? { AppraisalDate: appraisalDate } : {}),
      ...(appraisalTenor !== undefined ? { AppraisalTenorMonths: appraisalTenor } : {}),
      ...(computedExpiry ? { AppraisalExpiryDate: computedExpiry } : {}),
    };

    const fields: AiProposalField[] = [
      { key: 'CustomerName', label: 'Khách hàng sở hữu / CIF', value: `${owner.FullName} (${owner.CifKh})`, editable: false },
      { key: 'AssetCode', label: 'Mã TSBĐ / Số Giấy Chứng Nhận', value: payload.AssetCode ?? '', previousValue: existing?.AssetCode ?? undefined, editable: true },
      { key: 'AssetType', label: 'Phân loại Tài sản bảo đảm', value: assetType, previousValue: existing?.AssetType, editable: true },
      { key: 'Address', label: 'Địa chỉ / Vị trí / Mô tả tài sản', value: address ?? '', previousValue: existing?.Address ?? undefined, editable: true },
      { key: 'NewAddress', label: 'Địa chỉ mới', value: newAddress ?? '', previousValue: existing?.NewAddress ?? undefined, editable: true },
      ...(payload.AppraisedValue !== undefined
        ? [{ key: 'AppraisedValue', label: 'Giá trị định giá (VNĐ)', value: String(payload.AppraisedValue), previousValue: existing?.AppraisedValue !== undefined ? String(existing.AppraisedValue) : undefined, editable: true, inputType: 'number' as const }]
        : []),
      { key: 'LtvPercent', label: 'Tỷ lệ LTV áp dụng (%)', value: assetType || rawLtv !== undefined ? String(ltvPercent) : '', previousValue: existing?.LtvPercent !== undefined ? String(existing.LtvPercent) : undefined, editable: true, inputType: 'number' },
      { key: 'AppraisalDate', label: 'Ngày định giá', value: appraisalDate ?? '', previousValue: existing?.AppraisalDate ?? undefined, editable: true },
      ...(payload.AppraisalTenorMonths !== undefined
        ? [{ key: 'AppraisalTenorMonths', label: 'Thời hạn định giá (Tháng)', value: String(payload.AppraisalTenorMonths), previousValue: existing?.AppraisalTenorMonths !== undefined && existing.AppraisalTenorMonths !== null ? String(existing.AppraisalTenorMonths) : undefined, editable: true, inputType: 'number' as const }]
        : []),
    ];

    return {
      proposal: {
        id: makeProposalId(target),
        target,
        targetLabel: TARGET_LABELS[target],
        mode,
        title: `${mode === 'create' ? 'Thêm TSĐB mới' : 'Cập nhật TSĐB'}${payload.AssetCode ? ` (${payload.AssetCode})` : ''} — ${owner.FullName}`,
        fields,
        payload: payload as Record<string, unknown>,
        status: 'pending',
        summary: null,
        error: null,
        createdAt: new Date().toISOString(),
      },
    };
  }

  if (target === 'tien-do-ho-so') {
    if (!perms.canWriteLoanProgress || !perms.userId) {
      return { error: 'Tài khoản hiện tại không có quyền hoặc chưa đăng nhập để cập nhật Báo cáo tiến độ hồ sơ.' };
    }
    const [teams, ownMemberships, customers] = await Promise.all([
      getTeams(),
      getOwnMembership(perms.userId, perms.userDisplayName ?? 'Tôi'),
      getCustomers(),
    ]);
    const team =
      teams.find((t) => t.Id === ownMemberships[0]?.TeamId) ??
      teams.find((t) => t.IsActive) ??
      teams[0];
    if (!team) {
      return { error: 'Hệ thống chưa cấu hình team kinh doanh để ghi báo cáo tiến độ.' };
    }

    const month = cleanStr(args.thang) ?? getToday().slice(0, 7);
    const existingRows = await getProgress(month, [perms.userId], false, team.Id);
    const entryId = cleanStr(args.entryId);
    const matchCust = findTargetCustomer(customers, {
      customerId: cleanNum(args.customerId),
      cif: cleanStr(args.cif),
      tenKhachHang: cleanStr(args.tenKhachHang) ?? cleanStr(args.hoTen),
    });

    const rawName = cleanStr(args.tenKhachHang) ?? cleanStr(args.hoTen) ?? matchCust.customer?.FullName ?? '';
    const existing =
      (entryId ? existingRows.find((r) => r.Id === entryId) : undefined) ??
      (rawName ? existingRows.find((r) => foldSearch(r.CustomerName) === foldSearch(rawName)) : undefined) ??
      null;

    const mode: 'create' | 'update' = existing ? 'update' : 'create';
    const customerKindRaw = cleanStr(args.loaiKhachHang);
    const customerKind: 'new' | 'existing' =
      customerKindRaw === 'new' || customerKindRaw === 'existing'
        ? customerKindRaw
        : existing?.CustomerKind ?? (matchCust.customer ? 'existing' : 'new');
    const customerId = customerKind === 'existing' ? (matchCust.customer?.Id ?? existing?.CustomerId ?? null) : null;
    const customerName = rawName || existing?.CustomerName || '';

    const caseType = (CASE_TYPES.find((c) => foldSearch(c) === foldSearch(cleanStr(args.loaiHoSo) ?? '')) ??
      existing?.CaseType ??
      'Mới') as LoanProgressInput['CaseType'];
    const loanTerm = (LOAN_TERMS.find((l) => foldSearch(l) === foldSearch(cleanStr(args.kyHanVay) ?? '')) ??
      existing?.LoanTerm ??
      'Ngắn hạn') as LoanProgressInput['LoanTerm'];
    const stage = (PROGRESS_STAGES.find((s) => foldSearch(s) === foldSearch(cleanStr(args.tienDo) ?? '')) ??
      existing?.Stage ??
      'Mới nhận hồ sơ') as LoanProgressInput['Stage'];

    const amountVal = cleanNum(args.soTienVay);
    const cardsVal = cleanNum(args.soThe);
    const feesVal = cleanNum(args.phiDichVu);
    const insVal = cleanNum(args.baoHiem);

    const payload: LoanProgressInput = {
      TeamId: existing?.TeamId ?? team.Id,
      AssigneeId: existing?.AssigneeId ?? perms.userId,
      Month: existing?.Month ?? month,
      CustomerKind: customerKind,
      CustomerId: customerId,
      CustomerName: customerName,
      Amount: amountVal !== undefined ? amountVal : (existing?.Amount ?? null),
      Cards: cardsVal !== undefined ? cardsVal : (existing?.Cards ?? null),
      Fees: feesVal !== undefined ? feesVal : (existing?.Fees ?? null),
      Insurance: insVal !== undefined ? insVal : (existing?.Insurance ?? null),
      CaseType: caseType,
      LoanTerm: loanTerm,
      Stage: stage,
    };

    const invalid = validateProgress(payload);
    if (invalid) return { error: invalid };

    const fields: AiProposalField[] = [
      { key: 'Month', label: 'Tháng báo cáo', value: payload.Month, editable: true },
      { key: 'CustomerName', label: 'Khách hàng', value: payload.CustomerName, previousValue: existing?.CustomerName, editable: true },
      { key: 'CaseType', label: 'Loại hồ sơ', value: payload.CaseType, previousValue: existing?.CaseType, editable: true },
      { key: 'LoanTerm', label: 'Kỳ hạn vay', value: payload.LoanTerm, previousValue: existing?.LoanTerm, editable: true },
      { key: 'Stage', label: 'Bước tiến độ', value: payload.Stage, previousValue: existing?.Stage, editable: true },
      { key: 'Amount', label: 'Quy mô giải ngân (VNĐ)', value: payload.Amount !== null ? String(payload.Amount) : '', previousValue: existing?.Amount !== null && existing?.Amount !== undefined ? String(existing.Amount) : undefined, editable: true, inputType: 'number' },
      { key: 'Cards', label: 'Số thẻ', value: payload.Cards !== null ? String(payload.Cards) : '', previousValue: existing?.Cards !== null && existing?.Cards !== undefined ? String(existing.Cards) : undefined, editable: true, inputType: 'number' },
      { key: 'Fees', label: 'Phí dịch vụ (VNĐ)', value: payload.Fees !== null ? String(payload.Fees) : '', previousValue: existing?.Fees !== null && existing?.Fees !== undefined ? String(existing.Fees) : undefined, editable: true, inputType: 'number' },
      { key: 'Insurance', label: 'Bảo hiểm (VNĐ)', value: payload.Insurance !== null ? String(payload.Insurance) : '', previousValue: existing?.Insurance !== null && existing?.Insurance !== undefined ? String(existing.Insurance) : undefined, editable: true, inputType: 'number' },
    ];

    return {
      proposal: {
        id: makeProposalId(target),
        target,
        targetLabel: TARGET_LABELS[target],
        mode,
        title: `${mode === 'create' ? 'Thêm hồ sơ tiến độ' : 'Cập nhật tiến độ hồ sơ'}: ${payload.CustomerName} (${payload.Month})`,
        fields,
        payload: payload as unknown as Record<string, unknown>,
        existingMeta: existing ? (existing as unknown as Record<string, unknown>) : undefined,
        status: 'pending',
        summary: null,
        error: null,
        createdAt: new Date().toISOString(),
      },
    };
  }

  if (target === 'kiem-soat-sau-vay') {
    if (!perms.canWritePostLoan) {
      return { error: 'Tài khoản hiện tại không có quyền module Tín dụng để ghi Kiểm soát sau vay.' };
    }
    const customers = await getCustomers();
    const match = findTargetCustomer(customers, {
      customerId: cleanNum(args.customerId),
      cif: cleanStr(args.cif),
      cccd: cleanStr(args.cccd),
      tenKhachHang: cleanStr(args.tenKhachHang),
    });
    if (match.ambiguous) {
      return { error: 'Có nhiều khách hàng khớp tên, vui lòng nêu rõ mã CIF.' };
    }
    if (!match.customer) {
      return { error: 'Không tìm thấy khách hàng để lập biên bản kiểm soát sau vay.' };
    }
    const owner = match.customer;
    const rawType = cleanStr(args.loaiKiemTra);
    const controlType: PostLoanControlRecord['ControlType'] =
      rawType === 'purpose' || rawType === 'periodic' || rawType === 'collateral' ? rawType : 'periodic';
    const rawResult = cleanStr(args.ketQua);
    const result: PostLoanControlRecord['Result'] =
      rawResult === 'pass' || rawResult === 'watch' || rawResult === 'fail' ? rawResult : 'pass';
    const performedDate = cleanStr(args.ngayThucHien) ?? getToday();
    const dueDate = cleanStr(args.ngayDenHan) ?? performedDate;
    const periodIndex = cleanNum(args.kyKiemTra) ?? 1;
    const masterHdtd = cleanStr(args.soHdtd) ?? null;
    const findings = cleanStr(args.ghiNhan) ?? cleanStr(args.noiDung) ?? null;
    const controlKey =
      cleanStr(args.controlKey) ?? `ai_${controlType}_${owner.Id}_${performedDate}_p${periodIndex}`;

    const payload: Partial<PostLoanControlRecord> = {
      ControlKey: controlKey,
      ControlType: controlType,
      CustomerId: owner.Id,
      MasterHdtd: masterHdtd,
      PeriodIndex: periodIndex,
      DueDate: dueDate,
      PerformedDate: performedDate,
      Result: result,
      Findings: findings,
    };

    const fields: AiProposalField[] = [
      { key: 'CustomerName', label: 'Khách hàng', value: `${owner.FullName} (${owner.CifKh})`, editable: false },
      { key: 'ControlType', label: 'Loại kiểm tra', value: controlType, editable: true },
      { key: 'MasterHdtd', label: 'Số HĐTD', value: masterHdtd ?? '', editable: true },
      { key: 'PeriodIndex', label: 'Kỳ kiểm tra', value: String(periodIndex), editable: true, inputType: 'number' },
      { key: 'PerformedDate', label: 'Ngày thực hiện', value: performedDate, editable: true },
      { key: 'DueDate', label: 'Ngày đến hạn', value: dueDate, editable: true },
      { key: 'Result', label: 'Kết quả (pass/watch/fail)', value: result, editable: true },
      { key: 'Findings', label: 'Kết quả ghi nhận', value: findings ?? '', editable: true, inputType: 'textarea' },
    ];

    return {
      proposal: {
        id: makeProposalId(target),
        target,
        targetLabel: TARGET_LABELS[target],
        mode: 'create',
        title: `Ghi nhận kiểm soát sau vay: ${owner.FullName}`,
        fields,
        payload: payload as Record<string, unknown>,
        status: 'pending',
        summary: null,
        error: null,
        createdAt: new Date().toISOString(),
      },
    };
  }

  // blog-nghiep-vu
  if (!perms.canWriteBlog) {
    return { error: 'Tài khoản hiện tại không có quyền tạo/sửa bài viết Blog nghiệp vụ.' };
  }
  const title = cleanStr(args.tieuDe);
  const content = cleanStr(args.noiDung);
  if (!title || !content) {
    return { error: 'Để tạo/cập nhật bài Blog cần có Tiêu đề (`tieuDe`) và Nội dung (`noiDung`).' };
  }
  const blogId = cleanStr(args.blogId);
  let existingBlog: BlogPost | null = null;
  if (blogId) {
    const posts = await getBlogPosts();
    existingBlog = posts.find((p) => p.id === blogId) ?? null;
  }
  const mode: 'create' | 'update' = existingBlog ? 'update' : 'create';
  const tags = Array.isArray(args.theTag)
    ? args.theTag.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
    : cleanStr(args.theTag)
      ? cleanStr(args.theTag)!.split(',').map((t) => t.trim()).filter(Boolean)
      : existingBlog?.tags ?? [];
  const draft: BlogPostDraft = {
    title,
    category: cleanStr(args.danhMuc) ?? existingBlog?.category ?? 'Nghiệp vụ',
    summary: cleanStr(args.tomTat) ?? content.slice(0, 180),
    content,
    tags,
    isPinned: typeof args.ghim === 'boolean' ? args.ghim : existingBlog?.isPinned ?? false,
  };

  const fields: AiProposalField[] = [
    { key: 'title', label: 'Tiêu đề', value: draft.title, previousValue: existingBlog?.title, editable: true },
    { key: 'category', label: 'Chuyên mục', value: draft.category, previousValue: existingBlog?.category, editable: true },
    { key: 'summary', label: 'Tóm tắt', value: draft.summary, previousValue: existingBlog?.summary, editable: true, inputType: 'textarea' },
    { key: 'content', label: 'Nội dung (Markdown)', value: draft.content, editable: true, inputType: 'textarea' },
  ];

  return {
    proposal: {
      id: makeProposalId(target),
      target,
      targetLabel: TARGET_LABELS[target],
      mode,
      title: `${mode === 'create' ? 'Đăng bài Blog mới' : 'Cập nhật bài Blog'}: ${draft.title}`,
      fields,
      payload: draft as unknown as Record<string, unknown>,
      existingMeta: existingBlog ? { id: existingBlog.id } : undefined,
      status: 'pending',
      summary: null,
      error: null,
      createdAt: new Date().toISOString(),
    },
  };
}

export function updateProposalFieldValue(
  proposal: AiWriteProposal,
  fieldKey: string,
  rawValue: string
): AiWriteProposal {
  const targetField = proposal.fields.find((f) => f.key === fieldKey);
  if (!targetField || !targetField.editable) return proposal;

  const fields = proposal.fields.map((f) => (f.key === fieldKey ? { ...f, value: rawValue } : f));
  const payload = { ...proposal.payload };

  if (proposal.target === 'tai-san-bao-dam' && fieldKey === 'AssetType') {
    const ltv = defaultLtvForAssetType(rawValue);
    return { ...proposal, fields: fields.map((field) => field.key === 'LtvPercent' ? { ...field, value: String(ltv) } : field),
      payload: { ...payload, AssetType: rawValue, LtvPercent: ltv }, error: null };
  }

  if (proposal.target === 'hang-ton-kho' && targetField.inputType === 'number') {
    const value = rawValue.trim().replace(',', '.');
    payload[fieldKey] = /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : undefined;
    return { ...proposal, fields, payload, error: null };
  }
  if (targetField.inputType === 'number') {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      payload[fieldKey] = proposal.target === 'tien-do-ho-so' ? null : undefined;
    } else {
      const parsed = cleanNum(trimmed);
      if (parsed !== undefined) payload[fieldKey] = parsed;
    }
  } else {
    const trimmed = rawValue.trim();
    payload[fieldKey] = trimmed ? rawValue : null;
  }

  return { ...proposal, fields, payload, error: null };
}

export async function executeAiWriteProposal(
  proposal: AiWriteProposal,
  opts: { canWriteInventory?: boolean; userDisplayName?: string | null; deps?: ExecuteProposalDeps } = {}
): Promise<{ summary: string }> {
  const deps = opts.deps ?? {};
  if (proposal.target === 'hang-ton-kho') {
    if (!opts.canWriteInventory) throw new Error('Tài khoản không có quyền cập nhật kho.');
    const error = stockValidationError(proposal.payload);
    if (error) throw new Error(error);
    await (deps.saveInventory ?? saveAiInventory)(proposal);
    return { summary: proposal.title + ' thành công.' };
  }

  const saveCollateral = deps.saveCollateral ?? saveCollateralAPI;
  const saveLoanProgress = deps.saveProgress ?? saveProgress;
  const savePostLoan = deps.savePostLoan ?? savePostLoanControlRecordAPI;
  const createBlog = deps.createBlogPost ?? createBlogPostAPI;
  const updateBlog = deps.updateBlogPost ?? updateBlogPostAPI;

  if (proposal.target === 'khach-hang') {
    const input = proposal.payload as Partial<Customer>;
    const rows = await (deps.fetchCustomers ?? (() => fetchCustomersStrictAPI({ includeArchived: true })))();
    const { customer, error } = matchIntake(rows, input);
    if (error) throw new Error(error);
    if (!!customer !== (proposal.mode === 'update') || customer?.Id !== input.Id) {
      throw new Error('Danh sách khách hàng đã thay đổi. Vui lòng lập lại đề xuất.');
    }
    const data = customer ? missingFields(input, customer) : { ...input, CifKh: input.CifKh?.trim() ?? '' };
    if (customer && !Object.keys(data).length) throw new Error('Không có trường trống cần bổ sung.');
    const saved = await (deps.saveCustomer ?? saveAiCustomer)(data, customer);
    return { summary: `Đã ${customer ? 'bổ sung thông tin cho' : 'tạo'} khách hàng ${saved.FullName}.` };
  }

  if (proposal.target === 'tai-san-bao-dam') {
    const payload = { ...(proposal.payload as Partial<Collateral>) };
    delete payload.Note;
    if (!payload.AssetType) throw new Error('Chọn phân loại tài sản bảo đảm trước khi lưu.');
    if (payload.AppraisedValue === undefined || payload.AppraisedValue <= 0) throw new Error('Nhập giá trị định giá lớn hơn 0.');
    payload.Value = payload.AppraisedValue;
    payload.AppraisalExpiryDate = payload.AppraisalDate ? appraisalExpiryDate(payload) : null;
    const saved = await saveCollateral(payload);
    return {
      summary:
        proposal.mode === 'create'
          ? `Đã thêm TSĐB mới${saved.AssetCode ? ` (${saved.AssetCode})` : ''} thành công.`
          : `Đã cập nhật TSĐB${saved.AssetCode ? ` (${saved.AssetCode})` : ''} thành công.`,
    };
  }

  if (proposal.target === 'tien-do-ho-so') {
    const input = proposal.payload as unknown as LoanProgressInput;
    const existing = proposal.existingMeta as unknown as LoanProgressEntry | undefined;
    const saved = await saveLoanProgress(input, existing);
    return {
      summary: `${proposal.mode === 'create' ? 'Đã thêm' : 'Đã cập nhật'} tiến độ hồ sơ "${saved.CustomerName}" — ${saved.Stage}.`,
    };
  }

  if (proposal.target === 'kiem-soat-sau-vay') {
    const saved = await savePostLoan(proposal.payload as Partial<PostLoanControlRecord>);
    return {
      summary: `Đã lưu biên bản kiểm soát sau vay (${saved.ControlType}, ngày ${saved.PerformedDate}).`,
    };
  }

  // blog-nghiep-vu
  const draft = proposal.payload as unknown as BlogPostDraft;
  const existingId = typeof proposal.existingMeta?.id === 'string' ? proposal.existingMeta.id : null;
  if (existingId) {
    const updated = await updateBlog(existingId, draft);
    return { summary: `Đã cập nhật bài Blog "${updated.title}".` };
  }
  const created = await createBlog(draft, opts.userDisplayName ?? 'Cán bộ nghiệp vụ');
  return { summary: `Đã đăng bài Blog mới "${created.title}".` };
}
