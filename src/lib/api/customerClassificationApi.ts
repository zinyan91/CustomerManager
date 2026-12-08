import { supabase } from '../supabase';
import { chunk } from '../utils';

export interface CustomerClassification {
  CustomerId: number;
  HasLoan: boolean;
  HasDeposit: boolean;
  HasPledge: boolean;
  DebtGroup: number | null;
  DebtPeriod: string | null;
}

export async function fetchCustomerClassificationAPI(customerIds: number[]) {
  const batches = await Promise.all(chunk(customerIds, 250).map(async ids => {
    const { data, error } = await supabase.rpc('customer_portfolio_classification_v2', { customer_ids: ids });
    if (error) throw new Error(error.message);
    return (data ?? []) as CustomerClassification[];
  }));
  return new Map(batches.flat().map(row => [row.CustomerId, row]));
}

