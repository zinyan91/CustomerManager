import { supabase } from '../supabase';
import { allPages } from './paging';
import type { PostLoanControlRecord } from '../../types';
import { fetchCustomerIdsInScopeAPI } from './customerApi';
import { fetchByCustomerScope, type OwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';

export async function fetchPostLoanControlRecordsAPI(scope: OwnerScope = getActiveOwnerScope()): Promise<PostLoanControlRecord[]> {
  const ids = await fetchCustomerIdsInScopeAPI(scope);
  return fetchByCustomerScope<PostLoanControlRecord>(
    ids,
    async (part) => allPages<PostLoanControlRecord>((from, to) => {
      let query = supabase
        .from('PostLoanControlRecords')
        .select('*')
        .order('PerformedDate', { ascending: false })
        .order('Id', { ascending: false });
      if (part) query = query.in('CustomerId', part);
      return query.range(from, to);
    }),
    (a, b) => (b.PerformedDate || '').localeCompare(a.PerformedDate || '')
  );
}

export async function savePostLoanControlRecordAPI(
  record: Partial<PostLoanControlRecord>
): Promise<PostLoanControlRecord> {
  if (!record.ControlKey) throw new Error('Thiếu khoá đợt kiểm tra!');
  if (!record.CustomerId) throw new Error('Thiếu khách hàng!');
  if (!record.PerformedDate) throw new Error('Vui lòng nhập ngày thực hiện!');
  if (!record.Result) throw new Error('Vui lòng chọn kết quả kiểm tra!');

  const { data: { session } } = await supabase.auth.getSession();
  const payload = {
    ControlType: record.ControlType,
    ControlKey: record.ControlKey,
    CustomerId: record.CustomerId,
    ContractId: record.ContractId ?? null,
    MasterHdtd: record.MasterHdtd ?? null,
    CollateralId: record.CollateralId ?? null,
    PeriodIndex: record.PeriodIndex ?? 1,
    DueDate: record.DueDate,
    PerformedDate: record.PerformedDate,
    PerformedBy: session?.user?.id ?? null,
    Result: record.Result,
    Findings: record.Findings ?? null,
    AppraisalId: record.AppraisalId ?? null,
  };

  const { data, error } = await supabase
    .from('PostLoanControlRecords')
    .upsert([payload], { onConflict: 'ControlKey' })
    .select();
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Lưu kết quả kiểm soát sau vay thất bại: bạn không có quyền cập nhật bản ghi này.');
  }
  return data[0];
}
