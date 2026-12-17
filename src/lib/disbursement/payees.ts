import { supabase } from '../supabase';
import type { DisbursementPayee } from '../disbursementDb';
import type { DossierCommon } from '../../components/documents/registry/types';
import { toIsoDate } from '../utils';

export async function readPayees() {
  const rows: DisbursementPayee[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from('DisbursementPayees')
      .select('*')
      .order('FullName')
      .order('Id')
      .range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data as DisbursementPayee[]));
    if (data.length < 500) return rows;
  }
}
export async function createPayee({ partyB: p, bank }: DossierCommon) {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('DisbursementPayees')
    .insert({
      Id: 'payee_' + crypto.randomUUID(),
      FullName: p.name.trim(),
      NationalId: p.cccd.trim(),
      IdCardIssuePlace: p.cccdPlace || null,
      IdCardIssueDate: toIsoDate(p.cccdDate),
      AccountNumber: bank.accNo,
      BankName: bank.name,
      BankBranch: bank.branch || null,
      BankAccounts: bank.accNo
        ? [{ accountNumber: bank.accNo, bankName: bank.name, bankBranch: bank.branch }]
        : [],
      CreatedAt: now,
      UpdatedAt: now,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as DisbursementPayee;
}
