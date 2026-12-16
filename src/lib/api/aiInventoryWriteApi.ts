import type { AiWriteProposal } from '../../types/ai';
import { supabase } from '../supabase';
import { foldSearch } from '../textFold';
import { allPages } from './paging';

export async function saveAiInventory(proposal: AiWriteProposal) {
  const { payload, existingMeta } = proposal;
  const table = supabase.from('InventoryItems');
  const values = { ...payload, UpdatedAt: new Date().toISOString() };
  if (proposal.mode === 'create') {
    const rows = await allPages<{ Code: string }>((from, to) => table.select('Code')
      .eq('CategoryName', payload.CategoryName).order('Id').range(from, to));
    if (rows.some(row => foldSearch(row.Code) === foldSearch(String(payload.Code))))
      throw new Error('Mã hàng đã có trong nhóm. Hãy đọc lại kho.');
    const { error } = await table.insert({ ...values, Id: proposal.id }).select('Id').single();
    if (error) throw new Error(error.message);
    return;
  }
  if (!existingMeta?.Id || !existingMeta.UpdatedAt) throw new Error('Thiếu phiên bản mặt hàng. Hãy đọc lại kho.');
  const { data, error } = await table.update(values).eq('Id', existingMeta.Id)
    .eq('CategoryName', payload.CategoryName).eq('UpdatedAt', existingMeta.UpdatedAt).select('Id').maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Mặt hàng đã thay đổi hoặc không còn quyền ghi. Hãy đọc lại kho.');
}
