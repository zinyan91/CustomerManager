import { identityCandidates } from '../ai/creditBatch';
import type { CreditDocumentType } from '../ai/creditDocument';
import { supabase } from '../supabase';
import type { Customer } from '../../types';
import type { ExtractedCollateral, ExtractedCustomer } from '../ai/creditExtract';
import { collateralAssetTypeValues } from '../collateralAssetOptions';
import { collateralToSave, customerToCreate, fillCustomerBlanks } from '../creditIntake';
import { saveCollateralAPI } from './collateralApi';
import { saveCustomerAPI } from './customerApi';

export interface CustomerMatch {
  customer: Customer;
  by: 'cif' | 'nationalId';
}

async function findOne(column: 'CifKh' | 'NationalId', value: string): Promise<Customer | null> {
  const { data, error } = await supabase.from('Customers').select('*').eq(column, value).limit(2);
  if (error) throw new Error(`Không tra được khách hàng: ${error.message}`);
  if (data && data.length > 1) throw new Error('Có nhiều khách hàng trùng thông tin định danh. Kiểm tra lại danh sách khách hàng.');
  return ((data ?? [])[0] as Customer | undefined) ?? null;
}

/**
 * Khách hàng đã có theo CIF, không có thì theo CCCD. Chỉ thấy khách hàng mà tài khoản được xem (RLS).
 * CIF và CCCD trỏ tới hai người khác nhau thì ném lỗi: số liệu trong hồ sơ hoặc trong hệ thống đang sai, không được đoán.
 */
export async function findCustomerForIntake(cif: string, nationalId: string): Promise<CustomerMatch | null> {
  const byCif = cif.trim() ? await findOne('CifKh', cif.trim()) : null;
  if (byCif && (!nationalId.trim() || byCif.NationalId?.replace(/\s/g, '') === nationalId.trim())) {
    return { customer: byCif, by: 'cif' };
  }
  const byId = nationalId.trim() ? await findOne('NationalId', nationalId.trim()) : null;
  if (byCif && byId && byCif.Id !== byId.Id) {
    throw new Error(`CIF ${cif.trim()} thuộc khách hàng ${byCif.FullName} nhưng CCCD ${nationalId.trim()} thuộc khách hàng ${byId.FullName}. Kiểm tra lại số liệu trong hồ sơ.`);
  }
  if (byCif) return { customer: byCif, by: 'cif' };
  if (byId) return { customer: byId, by: 'nationalId' };
  return null;
}

export interface CollateralOutcome {
  index: number;
  ok: boolean;
  action?: 'created' | 'updated';
  error?: string;
}

export interface IntakeResult {
  customerId: number;
  customerName: string;
  customerAction: 'created' | 'updated' | 'unchanged';
  /** Tên các ô khách hàng được điền thêm (khi khách hàng đã có). */
  filled: string[];
  written: Partial<Customer>;
  collaterals: CollateralOutcome[];
}

/** Tài sản đã có cùng mã tài sản; null nếu chưa có. */
async function findCollateralByCode(code: string): Promise<{ Id: number; CustomerId: number } | null> {
  const { data, error } = await supabase.from('Collaterals').select('Id, CustomerId').eq('AssetCode', code).limit(1);
  if (error) throw new Error(`Không tra được tài sản: ${error.message}`);
  return ((data ?? [])[0] as { Id: number; CustomerId: number } | undefined) ?? null;
}

async function saveOneCollateral(customerId: number, index: number, c: ExtractedCollateral, valuation: boolean): Promise<CollateralOutcome> {
  try {
    const code = c.assetCode.trim();
    if (valuation && (!code || !collateralAssetTypeValues.includes(c.assetType))) {
      throw new Error('Kiểm tra mã tài sản và chọn loại tài sản trong danh mục.');
    }
    let existing = code ? await findCollateralByCode(code) : null;
    if (valuation && !existing && c.noticeNumber) existing = await findCollateralByCode(c.noticeNumber);
    if (existing && existing.CustomerId !== customerId) {
      return { index, ok: false, error: `Mã tài sản "${code}" đã thuộc một khách hàng khác trong hệ thống.` };
    }
    const fields = collateralToSave(customerId, c);
    if (valuation) delete fields.Note;
    if (valuation && existing) {
      if (!fields.Address) delete fields.Address;
      if (!fields.AppraisalDate) {
        delete fields.AppraisalDate;
        delete fields.AppraisalExpiryDate;
        delete fields.AppraisalTenorMonths;
      }
    }
    await saveCollateralAPI({ ...fields, ...(existing ? { Id: existing.Id } : {}) });
    return { index, ok: true, action: existing ? 'updated' : 'created' };
  } catch (err) {
    return { index, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Ghi hồ sơ tín dụng vào hệ thống: khách hàng (đã có thì chỉ điền ô trống, chưa có thì tạo mới) rồi từng tài sản
 * (trùng mã tài sản của chính khách hàng thì cập nhật). Lỗi khách hàng thì ném lỗi và chưa ghi gì; lỗi từng tài sản
 * được trả trong kết quả để các tài sản khác vẫn lưu. `skip` là các tài sản đã lưu ở lần trước, không ghi lại.
 */
export async function recordCreditIntake(args: {
  customer: ExtractedCustomer;
  collaterals: ExtractedCollateral[];
  skip?: ReadonlySet<number>;
  expectedCustomerId?: number;
  savedCustomerId?: number;
  documentType?: CreditDocumentType;
}): Promise<IntakeResult> {
  const { customer, documentType, skip = new Set<number>() } = args;
  if (documentType === 'contract') throw new Error('Duyệt HĐTD trong Quản lý khoản vay.');
  const collaterals = documentType === 'proposal' || documentType === 'identity' ? [] : args.collaterals;
  const match = await findCustomerForIntake(customer.cif, customer.nationalId);

  if (args.expectedCustomerId !== undefined && match?.customer.Id !== args.expectedCustomerId) {
    throw new Error('Khách hàng đã thay đổi. Hãy đối chiếu lại trước khi lưu.');
  }
  if (documentType === 'identity' && match && customer.cif.trim() && match.customer.CifKh &&
      match.customer.CifKh.trim() !== customer.cif.trim()) {
    throw new Error('CIF không khớp với khách hàng đã chọn.');
  }
  if (documentType === 'identity' && match && customer.nationalId && match.customer.NationalId &&
      customer.nationalId !== match.customer.NationalId.replace(/\s/g, '')) {
    throw new Error('CCCD không khớp với khách hàng đã chọn.');
  }
  if (documentType === 'identity' && match && !match.customer.NationalId && customer.fullName &&
      !identityCandidates([match.customer], customer).length) {
    throw new Error('Thông tin cá nhân không khớp với CIF đã chọn. Hãy đối chiếu lại trước khi lưu.');
  }
  let row: Customer;
  let action: IntakeResult['customerAction'];
  let filled: string[] = [];
  let written: Partial<Customer> = {};
  if (documentType === 'valuation') {
    if (!match || (args.savedCustomerId !== undefined && args.savedCustomerId !== match.customer.Id) ||
        (customer.cif.trim() && match.customer.CifKh && customer.cif.trim() !== match.customer.CifKh.trim()) ||
        (customer.nationalId && match.customer.NationalId && customer.nationalId !== match.customer.NationalId.replace(/\s/g, ''))) {
      throw new Error('Chưa xác định được khách hàng. Kiểm tra CIF hoặc CCCD người vay.');
    }
    row = match.customer;
    action = 'unchanged';
  } else if (args.savedCustomerId !== undefined) {
    if (match?.customer.Id !== args.savedCustomerId) {
      throw new Error('Thông tin không còn khớp với khách hàng đã lưu. Chưa ghi tài sản.');
    }
    row = match.customer;
    action = 'unchanged';
  } else if (match) {
    const fill = fillCustomerBlanks(match.customer, customer);
    filled = fill.labels;
    if (fill.labels.length > 0) {
      const { Id, CifKh, FullName, NationalId } = match.customer;
      written = fill.patch;
      row = await saveCustomerAPI({ Id, CifKh, FullName, NationalId, ProfileVersion: match.customer.ProfileVersion, ...fill.patch });
      action = 'updated';
    } else {
      row = match.customer;
      action = 'unchanged';
    }
  } else {
    written = customerToCreate(customer);
    row = await saveCustomerAPI(written);
    action = 'created';
  }

  const outcomes: CollateralOutcome[] = [];
  for (const [index, c] of collaterals.entries()) {
    if (skip.has(index)) continue;
    outcomes.push(await saveOneCollateral(row.Id, index, c, documentType === 'valuation'));
  }
  return { customerId: row.Id, customerName: row.FullName, customerAction: action, filled, written, collaterals: outcomes };
}
