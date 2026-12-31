import { supabase } from '../supabase';
import type { LoanContract, RepaymentSchedule } from '../../types';
import { chunk } from '../utils';
import type { DuePeriodRow } from '../duePeriod';
import { findKunnNumberClash } from '../creditContract';
import { unarchiveCustomer } from './customerApi';
import { applyOwnerScope, customerEmbed, type OwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';
import { allPages } from './paging';
import { isScheduleFullySettled } from '../loanMath';
import type { KunnSavePlan } from '../kunnSavePlan';

export async function fetchContractsStrictAPI(scope: OwnerScope = getActiveOwnerScope(), view?: 'dashboard'): Promise<LoanContract[]> {
  const rows = await allPages<LoanContract>((from, to) => applyOwnerScope(
    supabase.from('LoanContracts').select(`*, ${customerEmbed(scope, view)}` as '*').is('MovedToPledgeLoanId', null),
    scope,
    'customer.OwnerId'
  ).order('Id').range(from, to));
  return rows.sort((a, b) => (a.customer?.FullName || '').localeCompare(b.customer?.FullName || '', 'vi'));
}

export async function fetchContractsAPI(scope: OwnerScope = getActiveOwnerScope()): Promise<LoanContract[]> {
  try {
    return await fetchContractsStrictAPI(scope);
  } catch (err) {
    console.error("fetchContractsAPI error:", err);
    return [];
  }
}

export async function fetchContractsByCustomerAPI(customerId: number): Promise<LoanContract[]> {
  const { data, error } = await supabase
    .from('LoanContracts')
    .select('*, customer:Customers(*)')
    .eq('CustomerId', customerId)
    .is('MovedToPledgeLoanId', null)
    .order('Id', { ascending: false });
  if (error) throw new Error(`Không nạp được danh sách KUNN: ${error.message}`);
  return data || [];
}

async function assertKunnNumberFree(contractNumber: string, selfId?: number | null): Promise<void> {
  if (!contractNumber) return;

  const { data, error } = await supabase
    .from('LoanContracts')
    .select('Id, ContractNumber')
    .ilike('ContractNumber', `%${contractNumber}%`);

  if (error) throw error;

  const clashId = findKunnNumberClash(contractNumber, data || [], selfId ?? null);
  if (clashId !== null) {
    throw new Error(
      `Số KUNN "${contractNumber}" đã được dùng cho khoản vay Id ${clashId}. `
      + 'Số KUNN là số chứng từ, không được trùng — đối chiếu GNN giấy rồi nhập số khác.'
    );
  }
}

function kunnNumberError(error: any, contractNumber: string): Error {
  if (error?.code === '23505') {
    return new Error(
      `Số KUNN "${contractNumber}" đã tồn tại trong hệ thống. `
      + 'Có thể khoản vay đó thuộc khách hàng của banker khác nên không hiện ra ở đây. '
      + 'Đối chiếu GNN giấy rồi nhập số khác.'
    );
  }
  return error;
}

function cleanKunnPayload(contract: Partial<LoanContract>) {
  const isUpdate = !!contract.Id;
  const hasContractNumber = !isUpdate || contract.ContractNumber !== undefined;
  const contractNumber = (contract.ContractNumber || '').trim();

  if (!isUpdate) {
    if (!contract.CustomerId) {
      throw new Error('Khách hàng vay là bắt buộc!');
    }
    if (!contractNumber) {
      throw new Error('Số Hợp đồng tín dụng là bắt buộc!');
    }
  }

  const cleanContract = { ...contract };
  delete cleanContract.customer;
  delete cleanContract.collateral;
  delete cleanContract.contractCollaterals;

  if (!isUpdate) {
    delete cleanContract.Id;
  }

  if (hasContractNumber) {
    cleanContract.ContractNumber = contractNumber;
  }
  if (!isUpdate) {
    cleanContract.ContractType = cleanContract.ContractType ?? 0;
    cleanContract.IsSettled = cleanContract.IsSettled ?? false;
    cleanContract.IsRestructured = cleanContract.IsRestructured ?? false;
  }

  return cleanContract;
}

async function prepareKunn(contract: Partial<LoanContract>) {
  const cleaned = cleanKunnPayload(contract);
  if (cleaned.ContractNumber) await assertKunnNumberFree(cleaned.ContractNumber, cleaned.Id ?? null);
  return cleaned;
}

export async function saveKunnBundleAPI(plan: KunnSavePlan): Promise<{contract: LoanContract; schedules: RepaymentSchedule[]}> {
  const contract = await prepareKunn(plan.contract);
  const previous = plan.previous ? cleanKunnPayload(plan.previous) : null;
  if (previous) previous.ContractNumber = plan.previous?.ContractNumber;
  const { data, error } = await supabase.rpc('save_kunn_bundle', { plan: { ...plan, previous, contract } });
  if (error) throw kunnNumberError(error, contract.ContractNumber ?? '');
  return { contract: { ...data.contract, customer: plan.previous?.customer ?? plan.contract.customer }, schedules: data.schedules };
}

export async function saveContractAPI(contract: Partial<LoanContract>): Promise<LoanContract> {
  const cleanContract = await prepareKunn(contract);
  const contractNumber = cleanContract.ContractNumber ?? '';
  const isUpdate = !!cleanContract.Id;

  if (isUpdate) {
    const { data, error } = await supabase
      .from('LoanContracts')
      .update(cleanContract)
      .eq('Id', cleanContract.Id)
      .select('*, customer:Customers(*)');
    if (error) throw kunnNumberError(error, contractNumber);
    if (!data || data.length === 0) {
      throw new Error('Cập nhật khoản vay thất bại: bạn không có quyền sửa hoặc khoản vay không còn tồn tại.');
    }
    return data[0];
  } else {
    const { data, error } = await supabase
      .from('LoanContracts')
      .insert([cleanContract])
      .select('*, customer:Customers(*)')
      .single();
    if (error) throw kunnNumberError(error, contractNumber);
    if (!data.IsSettled) await unarchiveCustomer(data.CustomerId);
    return data;
  }
}

export async function deleteContractAPI(contractId: number): Promise<void> {
  if (!contractId) throw new Error('Thiếu khoản vay!');

  const { error } = await supabase.rpc('delete_kunn_with_schedule', { contract_id: contractId });
  if (error) throw error;
}

export async function fetchRepaymentSchedulesAPI(contractId: number): Promise<RepaymentSchedule[]> {
  try {
    return await allPages<RepaymentSchedule>((from, to) => supabase
      .from('RepaymentSchedules')
      .select('*')
      .eq('ContractId', contractId)
      .order('PeriodNumber', { ascending: true })
      .order('Id', { ascending: true })
      .range(from, to));
  } catch (err) {
    throw new Error(`Không nạp được lịch trả nợ: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export async function saveKunnPrincipalPlanAPI(
  previous: LoanContract,
  next: LoanContract,
  before: RepaymentSchedule[],
  after: RepaymentSchedule[],
): Promise<void> {
  const changes = after.flatMap((row, index) => row === before[index] ? [] : [{
    before: before[index],
    after: {
      PrincipalAmount: row.PrincipalAmount,
      ActualPaidPrincipal: row.ActualPaidPrincipal ?? null,
      ActualPaidInterest: row.ActualPaidInterest ?? null,
    },
  }]);
  const { error } = await supabase.rpc('save_kunn_principal_plan', {
    contract_id: previous.Id,
    previous_start: previous.PrincipalRepaymentStartDate ?? null,
    next_start: next.PrincipalRepaymentStartDate ?? null,
    previous_monthly: previous.MonthlyPrincipalAmount ?? null,
    next_monthly: next.MonthlyPrincipalAmount ?? null,
    debt_group: next.DebtGroup ?? null,
    schedule_changes: changes,
  });
  if (error) throw new Error(error.message);
}

const SCHEDULE_COLUMNS = 'Id, ContractId, PeriodNumber, DueDate, TotalAmount, IsPaid';
const SCHEDULE_PAGE = 1000;
const CONTRACT_LOT = 200;

async function fetchOutstandingLot(lot: number[], cutoffIso: string): Promise<DuePeriodRow[]> {
  const all: DuePeriodRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('RepaymentSchedules')
      .select(SCHEDULE_COLUMNS)
      .in('ContractId', lot)
      .or('IsPaid.is.null,IsPaid.eq.false')
      .lte('DueDate', cutoffIso)
      .order('Id', { ascending: true })
      .range(from, from + SCHEDULE_PAGE - 1);

    if (error) {
      throw new Error(`Không nạp được lịch trả nợ: ${error.message}`);
    }
    if (!data || data.length === 0) break;

    all.push(...(data as unknown as DuePeriodRow[]));
    if (data.length < SCHEDULE_PAGE) break;
    from += SCHEDULE_PAGE;
  }

  return all;
}

export async function fetchOutstandingSchedulesAPI(
  contractIds: number[],
  cutoffIso: string
): Promise<DuePeriodRow[]> {
  if (contractIds.length === 0) return [];

  const theoLo = await Promise.all(
    chunk(contractIds, CONTRACT_LOT).map(lot => fetchOutstandingLot(lot, cutoffIso))
  );

  return theoLo.flat();
}

async function fetchOutstandingDetailLot(lot: number[], cutoffIso: string): Promise<RepaymentSchedule[]> {
  const all: RepaymentSchedule[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('RepaymentSchedules')
      .select('*')
      .in('ContractId', lot)
      .or('IsPaid.is.null,IsPaid.eq.false')
      .lte('DueDate', cutoffIso)
      .order('Id', { ascending: true })
      .range(from, from + SCHEDULE_PAGE - 1);

    if (error) {
      throw new Error(`Không nạp được lịch trả nợ: ${error.message}`);
    }
    if (!data || data.length === 0) break;

    all.push(...(data as RepaymentSchedule[]));
    if (data.length < SCHEDULE_PAGE) break;
    from += SCHEDULE_PAGE;
  }

  return all;
}

export async function fetchOutstandingScheduleDetailsAPI(
  contractIds: number[],
  cutoffIso: string
): Promise<RepaymentSchedule[]> {
  if (contractIds.length === 0) return [];

  const theoLo = await Promise.all(
    chunk(contractIds, CONTRACT_LOT).map(lot => fetchOutstandingDetailLot(lot, cutoffIso))
  );

  return theoLo.flat();
}

export async function fetchPaidPrincipalMapAPI(): Promise<Record<number, number>> {
  const rows = await allPages<{ ContractId: number; PaidPrincipal: number | string | null }>((from, to) =>
    supabase
      .from('ContractPaidPrincipal')
      .select('ContractId, PaidPrincipal')
      .order('ContractId', { ascending: true })
      .range(from, to)
  );

  const map: Record<number, number> = {};
  for (const row of rows) {
    const paid = Number(row.PaidPrincipal);
    if (Number.isFinite(paid)) map[row.ContractId] = paid;
  }
  return map;
}

export const OVERDUE_COLUMNS =
  'ContractId, DueDate, IsPaid, PrincipalAmount, InterestAmount, OverdueInterestAmount, ActualPaidPrincipal, ActualPaidInterest, PrepaidPrincipalAmount';

export async function fetchPaidPrincipalForContractsAPI(
  contractIds: number[]
): Promise<Record<number, number>> {
  if (contractIds.length === 0) return {};

  const map: Record<number, number> = {};
  for (const lot of chunk(contractIds, CONTRACT_LOT)) {
    const { data, error } = await supabase
      .from('ContractPaidPrincipal')
      .select('ContractId, PaidPrincipal')
      .in('ContractId', lot);
    if (error) throw new Error(error.message);

    for (const row of data || []) {
      const paid = Number(row.PaidPrincipal);
      if (Number.isFinite(paid)) map[row.ContractId] = paid;
    }
  }
  return map;
}

export async function fetchOverdueSchedulesAPI(
  contractIds: number[],
  todayIso: string
): Promise<RepaymentSchedule[]> {
  if (contractIds.length === 0) return [];

  const all: RepaymentSchedule[] = [];
  for (const lot of chunk(contractIds, CONTRACT_LOT)) {
    const rows = await allPages<RepaymentSchedule>((from, to) =>
      supabase
        .from('RepaymentSchedules')
        .select(OVERDUE_COLUMNS)
        .in('ContractId', lot)
        .or('IsPaid.is.null,IsPaid.eq.false,ActualPaidPrincipal.gt.0,ActualPaidInterest.gt.0')
        .lt('DueDate', todayIso)
        .order('Id', { ascending: true })
        .range(from, to)
    );
    all.push(...rows.filter((s) => !isScheduleFullySettled(s)));
  }
  return all;
}

export async function bulkSaveRepaymentSchedulesAPI(schedules: Partial<RepaymentSchedule>[]): Promise<void> {
  if (schedules.length === 0) return;

  const withId = schedules.filter(s => s.Id && s.Id > 0);
  const withoutId = schedules.filter(s => !s.Id || s.Id <= 0);

  if (withId.length > 0) {
    const { data: upserted, error: upsertErr } = await supabase
      .from('RepaymentSchedules')
      .upsert(withId, { onConflict: 'Id' })
      .select('Id');
    if (upsertErr) {
      console.error('bulkSaveRepaymentSchedulesAPI upsert error:', upsertErr);

      for (const s of withId) {
        const { data: updated, error } = await supabase
          .from('RepaymentSchedules')
          .update(s)
          .eq('Id', s.Id)
          .select('Id');
        if (error) throw error;
        if (!updated || updated.length === 0) {
          throw new Error(`Không cập nhật được kỳ trả nợ #${s.Id}: bạn không có quyền sửa hoặc bản ghi không còn tồn tại.`);
        }
      }
    } else if (!upserted || upserted.length < withId.length) {
      throw new Error('Không cập nhật đủ lịch trả nợ: bạn không có quyền sửa hoặc kỳ trả nợ không còn tồn tại.');
    }
  }

  if (withoutId.length > 0) {
    const cleanWithoutId = withoutId.map(({ Id: _Id, ...rest }) => rest);
    const { error: insertErr } = await supabase.from('RepaymentSchedules').insert(cleanWithoutId);
    if (insertErr) throw insertErr;
  }
}

export async function deleteRepaymentSchedulesByIdsAPI(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const { data, error } = await supabase.from('RepaymentSchedules').delete().in('Id', ids).select('Id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Không xoá được kỳ trả nợ: bạn không có quyền xoá hoặc các kỳ đã bị xoá trước đó.');
  }
}

export async function deleteRepaymentSchedulesByContractAPI(contractId: number): Promise<void> {
  const { data, error } = await supabase.from('RepaymentSchedules').delete().eq('ContractId', contractId).select('Id');
  if (error) throw error;
  if (!data || data.length === 0) {
    const { data: remaining, error: checkErr } = await supabase
      .from('RepaymentSchedules')
      .select('Id')
      .eq('ContractId', contractId)
      .limit(1);
    if (checkErr) throw checkErr;
    if (remaining && remaining.length > 0) {
      throw new Error('Không xoá được lịch trả nợ: bạn không có quyền xoá lịch trả nợ của khoản vay này.');
    }
  }
}

export async function updateRepaymentScheduleAPI(schedule: Partial<RepaymentSchedule>): Promise<RepaymentSchedule> {
  if (!schedule.Id) throw new Error('Cần có Id kỳ trả nợ để cập nhật!');

  const cleanPayload: any = { ...schedule };

  const { data, error } = await supabase
    .from('RepaymentSchedules')
    .update(cleanPayload)
    .eq('Id', schedule.Id)
    .select();

  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Cập nhật kỳ trả nợ thất bại: bạn không có quyền sửa hoặc kỳ trả nợ không còn tồn tại.');
  }
  return data[0];
}
