import { supabase } from '../supabase';
import { allPages } from './paging';
import { applyOwnerScope, type OwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';
import type { Customer } from '../../types';
import {
  customerDeleteBlockers, customerDeleteBlockedMessage, isCustomerArchived, type CustomerLinkCounts,
} from '../customerStatus';

export interface CustomerQueryFilters {
  cif?: string;
  name?: string;
  nationalId?: string;
  includeArchived?: boolean;
}

/** Mã KH thuộc phạm vi; null = không lọc. Dùng cho bảng con không có cột chủ sở hữu. */
export async function fetchCustomerIdsInScopeAPI(scope: OwnerScope = getActiveOwnerScope()): Promise<number[] | null> {
  if (scope.kind === 'all') return null;
  const rows = await allPages<{ Id: number }>((from, to) =>
    applyOwnerScope(supabase.from('Customers').select('Id'), scope).order('Id').range(from, to));
  return rows.map(row => row.Id);
}

export async function fetchCustomersStrictAPI(
  filters?: CustomerQueryFilters,
  scope: OwnerScope = getActiveOwnerScope()
): Promise<Customer[]> {
  let query = applyOwnerScope(supabase.from('Customers').select('*'), scope).order('Id');
  if (filters?.cif) query = query.ilike('CifKh', `%${filters.cif}%`);
  if (filters?.name) query = query.ilike('FullName', `%${filters.name}%`);
  if (filters?.nationalId) query = query.ilike('NationalId', `%${filters.nationalId}%`);
  const sorted = (await allPages<Customer>((from, to) => query.range(from, to)))
    .sort((a, b) => (a.FullName || '').localeCompare(b.FullName || '', 'vi'));
  if (filters?.includeArchived === false) {
    return sorted.filter((c: Customer) => !isCustomerArchived(c));
  }
  return sorted;
}

export async function fetchCustomersAPI(
  filters?: CustomerQueryFilters,
  scope: OwnerScope = getActiveOwnerScope()
): Promise<Customer[]> {
  try {
    const list = await fetchCustomersStrictAPI(filters, scope);
    return filters?.includeArchived ? list : list.filter(c => !isCustomerArchived(c));
  } catch (err: any) {
    console.error("fetchCustomersAPI error:", err);
    return [];
  }
}

export async function fetchCustomerByIdAPI(id: number): Promise<Customer | null> {
  const { data, error } = await supabase.from('Customers').select('*').eq('Id', id).maybeSingle();
  if (error) throw error;
  return data ?? null;
}

export async function saveCustomerAPI(customer: Partial<Customer>): Promise<Customer> {
  const isUpdate = !!customer.Id;
  const cif = (customer.CifKh || '').trim();
  const name = (customer.FullName || '').trim();
  const nationalId = (customer.NationalId || '').trim();

  if (!cif) {
    throw new Error('Mã CIF Khách hàng là bắt buộc!');
  }
  if (!name) {
    throw new Error('Họ tên Khách hàng là bắt buộc!');
  }

  const { data: cifCheck } = await supabase
    .from('Customers')
    .select('Id, FullName, CifKh')
    .eq('CifKh', cif);

  const duplicateCif = (cifCheck || []).find(c => c.Id !== customer.Id);
  if (duplicateCif) {
    throw new Error(`Mã CIF "${cif}" đã tồn tại trên hệ thống (thuộc KH: ${duplicateCif.FullName})!`);
  }

  if (nationalId) {
    const { data: idCheck } = await supabase
      .from('Customers')
      .select('Id, FullName, NationalId')
      .eq('NationalId', nationalId);

    const duplicateId = (idCheck || []).find(c => c.Id !== customer.Id);
    if (duplicateId) {
      throw new Error(`Số CCCD/CMND "${nationalId}" đã tồn tại trên hệ thống (thuộc KH: ${duplicateId.FullName})!`);
    }
  }

  if (!isUpdate) {
    delete customer.Id;

    if (!customer.OwnerId) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        customer.OwnerId = session.user.id;
      }
    }
  }

  customer.CifKh = cif;
  customer.FullName = name;
  customer.NationalId = nationalId || null;

  if (isUpdate) {
    const { ProfileVersion, ...changes } = customer;
    if (ProfileVersion == null) throw new Error('Thiếu phiên bản hồ sơ. Hãy tải lại trang trước khi sửa.');
    const { data, error } = await supabase.from('Customers').update(changes)
      .eq('Id', customer.Id).eq('ProfileVersion', ProfileVersion).select().maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Hồ sơ đã thay đổi hoặc bạn không còn quyền sửa. Hãy tải lại trang trước khi lưu.');
    return data;
  } else {
    const { data, error } = await supabase.from('Customers').insert([customer]).select().single();
    if (error) throw error;
    return data;
  }
}

async function countRowsFor(table: string, customerId: number): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select('Id', { count: 'exact', head: true })
    .eq('CustomerId', customerId);
  if (error) throw error;
  return count || 0;
}

export async function fetchCustomerLinkCountsAPI(customerId: number): Promise<CustomerLinkCounts> {
  const [kunn, hdtd, collaterals, cards, mortgages, pledgeLoans, savingsBooks] = await Promise.all([
    countRowsFor('LoanContracts', customerId),
    countRowsFor('CreditContracts', customerId),
    countRowsFor('Collaterals', customerId),
    countRowsFor('CardContracts', customerId),
    countRowsFor('MortgageContracts', customerId),
    countRowsFor('PledgeLoans', customerId),
    countRowsFor('SavingsBooks', customerId),
  ]);
  return { kunn, hdtd, collaterals, cards, mortgages, pledgeLoans, savingsBooks };
}

export async function deleteCustomerAPI(id: number): Promise<void> {
  if (!id) throw new Error('Thiếu khách hàng!');

  const blocked = customerDeleteBlockedMessage(
    customerDeleteBlockers(await fetchCustomerLinkCountsAPI(id))
  );
  if (blocked) throw new Error(blocked);

  const { data, error } = await supabase.from('Customers').delete().eq('Id', id).select();
  if (error) {
    if (error.code === '23503') {
      throw new Error(
        'Không xoá được hồ sơ: vẫn còn bản ghi tín dụng gắn với khách hàng này. Nạp lại danh sách rồi thử lại.'
      );
    }
    throw error;
  }
  if (!data || data.length === 0) {
    throw new Error('Xoá thất bại: bạn không có quyền xoá hồ sơ này, hoặc hồ sơ đã bị xoá trước đó.');
  }
}

export async function setCustomerArchivedAPI(
  customerId: number, archived: boolean
): Promise<Customer> {
  if (!customerId) throw new Error('Thiếu khách hàng!');

  const { data, error } = await supabase
    .from('Customers')
    .update({ ArchivedAt: archived ? new Date().toISOString() : null })
    .eq('Id', customerId)
    .select()
    .single();

  if (error) throw error;
  if (!data) {
    throw new Error(archived
      ? 'Không lưu trữ được hồ sơ: không có dòng nào bị tác động.'
      : 'Không bỏ lưu trữ được hồ sơ: không có dòng nào bị tác động.');
  }
  return data;
}

export async function unarchiveCustomer(customerId?: number | null): Promise<void> {
  if (!customerId) return;
  const { data, error } = await supabase
    .from('Customers')
    .update({ ArchivedAt: null })
    .eq('Id', customerId)
    .not('ArchivedAt', 'is', null)
    .select('Id');
  if (error) throw error;
  if (data && data.length > 0) return;

  const { data: current, error: checkErr } = await supabase
    .from('Customers')
    .select('Id, ArchivedAt')
    .eq('Id', customerId)
    .maybeSingle();
  if (checkErr) throw checkErr;
  if (!current || current.ArchivedAt != null) {
    throw new Error('Không bỏ lưu trữ được hồ sơ khách hàng: bạn không có quyền cập nhật hoặc hồ sơ không tồn tại.');
  }
}
