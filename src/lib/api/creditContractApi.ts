import { supabase } from '../supabase';
import { allPages } from './paging';
import type { ApprovalExtension, CreditContract } from '../../types';
import { unarchiveCustomer, fetchCustomerIdsInScopeAPI } from './customerApi';
import { fetchByCustomerScope, type OwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';
import { mortgageLinkErrorMessage } from '../mortgageContract';

export async function fetchCreditContractsByCustomerAPI(customerId: number): Promise<CreditContract[]> {
  const query = supabase.from('CreditContracts').select('*').eq('CustomerId', customerId)
    .is('MovedToPledgeLoanId', null).order('HdtdNumber', { ascending: true }).order('Id');
  try {
    return await allPages<CreditContract>((from, to) => query.range(from, to));
  } catch (err) {
    throw new Error('Không nạp được danh sách HĐTD: ' + (err instanceof Error ? err.message : String(err)));
  }
}

export async function fetchAllCreditContractsAPI(scope: OwnerScope = getActiveOwnerScope(), scopedIds?: number[] | null): Promise<CreditContract[]> {
  const ids = scope.kind !== 'all' && scopedIds ? scopedIds : await fetchCustomerIdsInScopeAPI(scope);
  return fetchByCustomerScope<CreditContract>(
    ids,
    async (part) => {
      let query = supabase.from('CreditContracts').select('*').is('MovedToPledgeLoanId', null).order('HdtdNumber', { ascending: true }).order('Id');
      if (part) query = query.in('CustomerId', part);
      return allPages<CreditContract>((from, to) => query.range(from, to));
    },
    (a, b) => (a.HdtdNumber || '').localeCompare(b.HdtdNumber || '')
  );
}

export async function saveCreditContractAPI(cc: Partial<CreditContract>): Promise<CreditContract> {
  const isUpdate = !!cc.Id;
  const hdtdNumber = (cc.HdtdNumber || '').trim();

  if (!cc.CustomerId) throw new Error('Khách hàng vay là bắt buộc!');
  if (!hdtdNumber) throw new Error('Số Hợp đồng tín dụng là bắt buộc!');

  const clean: any = { ...cc, HdtdNumber: hdtdNumber };
  delete clean.customer;
  delete clean.ApprovalExtensions;
  if (!isUpdate) {
    delete clean.Id;
    clean.IsClosed = clean.IsClosed ?? false;
  } else if (clean.IsClosed === undefined) {
    delete clean.IsClosed;
  }

  const q = isUpdate
    ? supabase.from('CreditContracts').update(clean).eq('Id', clean.Id).select('*').single()
    : supabase.from('CreditContracts').insert([clean]).select('*').single();

  const { data, error } = await q;
  if (error) {
    if (error.code === '23505' || /uq_credit_contract_number|duplicate key/i.test(error.message)) {
      throw new Error(`Số HĐTD "${hdtdNumber}" đã tồn tại cho khách hàng này!`);
    }
    throw error;
  }
  if (!isUpdate && !data.IsClosed) await unarchiveCustomer(data.CustomerId);
  return data;
}

export async function deleteCreditContractAPI(id: number): Promise<void> {
  const { data, error } = await supabase
    .from('CreditContracts')
    .delete()
    .eq('Id', id)
    .select('Id');
  if (error) {
    const mortgageMessage = mortgageLinkErrorMessage(error, 'credit_contract');
    if (mortgageMessage) throw new Error(mortgageMessage);
    if (error.code === '23503') {
      const n = await countKunnOfCreditContractAPI(id);
      throw new Error(`Không xoá được HĐTD: còn ${n} KUNN đang gắn với hợp đồng này. Xoá KUNN trước.`);
    }
    throw error;
  }
  if (!data || data.length === 0) {
    throw new Error('Không xoá được HĐTD: không có quyền hoặc hợp đồng đã bị xoá.');
  }
}

export async function countKunnOfCreditContractAPI(creditContractId: number): Promise<number> {
  const { count, error } = await supabase
    .from('LoanContracts')
    .select('Id', { count: 'exact', head: true })
    .eq('CreditContractId', creditContractId);
  if (error) throw error;
  return count || 0;
}

export async function extendApprovalAPI(contract: CreditContract, initial: string, entry: ApprovalExtension) {
  const { data, error } = await supabase.from('CreditContracts')
    .update({ InitialApprovalEndDate: initial, ApprovalExtensions: [...(contract.ApprovalExtensions ?? []), entry] })
    .eq('Id', contract.Id).eq('CustomerId', contract.CustomerId)
    .select('*').single();
  if (error) throw new Error(error.message);
  return data as CreditContract;
}
