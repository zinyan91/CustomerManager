import type { LoanContract, RepaymentSchedule } from '../../types';
import type { EarlySettlementQuote } from '../loanSettlement';
import { supabase } from '../supabase';
import { fetchRepaymentSchedulesAPI } from './loanContractApi';

export interface AppliedSettlement {
  contract: LoanContract;
  schedules: RepaymentSchedule[] | null;
  reloadError: string | null;
}

export async function applyEarlySettlementAPI(contract: LoanContract, quote: EarlySettlementQuote): Promise<AppliedSettlement> {
  if (!quote.canSettle) throw new Error(quote.blockReason || 'Không thể tất toán khoản vay này.');

  const { error } = await supabase.rpc('apply_early_settlement', {
    p_contract_id: contract.Id,
    p_settled_date: quote.settlementDate,
    p_settled_row: quote.settledRow ?? null,
    p_delete_schedule_ids: quote.futureScheduleIds,
  });
  if (error) throw new Error(error.message);

  const settled: LoanContract = {
    ...contract,
    CurrentBalance: 0,
    IsSettled: true,
    SettledDate: quote.settlementDate,
    DebtGroup: 1,
  };
  // Đã ghi vào CSDL: lỗi đọc lại không được biến khoản đã tất toán thành "chưa ghi được" (ghi lại sẽ tất toán hai lần).
  try {
    return { contract: settled, schedules: await fetchRepaymentSchedulesAPI(contract.Id), reloadError: null };
  } catch (err) {
    return { contract: settled, schedules: null, reloadError: err instanceof Error ? err.message : String(err) };
  }
}
