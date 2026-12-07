import { supabase } from '../supabase';
import { validateCardDirectoryImport, type CardReportRow } from '../cardReport';
import { allPages } from './paging';

export interface ImportedCard {
  CardId: string;
  Cif: string;
  CustomerName: string;
  ContractNumber: string | null;
  ProductPlan: string;
  PlasticCode: string;
  Status: string;
  CreditLimit: number | null;
  PolicyCode: string;
}

export function fetchCardDirectoryAPI(): Promise<ImportedCard[]> {
  return allPages((from, to) => supabase.from('CardDirectory')
    .select('CardId,Cif,CustomerName,ContractNumber,ProductPlan,PlasticCode,Status,CreditLimit,PolicyCode')
    .eq('IsClosed', false).order('Cif').order('CardId').range(from, to));
}

export async function importCardDirectoryAPI(rows: CardReportRow[], closedCardIds: string[]) {
  validateCardDirectoryImport(rows);
  const { data, error } = await supabase.rpc('import_card_directory', { card_rows: rows, closed_ids: closedCardIds });
  if (error) throw new Error(error.message);
  return data as { saved: number; newCustomers: number; closed: number };
}

export async function saveImportedCardNumberAPI(cardId: string, contractNumber: string | null): Promise<void> {
  const { error } = await supabase.from('CardDirectory')
    .update({ ContractNumber: contractNumber }).eq('CardId', cardId).eq('IsClosed', false)
    .select('CardId').single();
  if (error) throw new Error(error.message);
}
