import { supabase } from '../supabase';
import type { Draft } from './draft';
const table = 'docs_disbursements';
const cols = 'id,revision,updated_at,payload';
export async function listDrafts(owner: string) {
  const rows: Draft[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase
      .from(table)
      .select(cols)
      .eq('owner_id', owner)
      .order('updated_at', { ascending: false })
      .order('id')
      .range(offset, offset + 99);
    if (error) throw error;
    rows.push(...(data as Draft[]));
    if (data.length < 100) return rows;
  }
}
const conflict = 'Hồ sơ đã thay đổi hoặc bị xóa. Hãy mở lại từ Tổng quan.';
export async function saveDraft(row: Draft) {
  const { id, payload, revision } = row;
  const query =
    revision === 0
      ? supabase.from(table).insert({ id, payload })
      : supabase
          .from(table)
          .update({ payload, revision: revision + 1, updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('revision', revision);
  const { data, error } = await query.select(cols).maybeSingle();
  if (error) throw error;
  if (!data) throw Error(conflict);
  return data as Draft;
}
export async function removeDraft(row: Draft) {
  const { data, error } = await supabase
    .from(table)
    .delete()
    .eq('id', row.id)
    .eq('revision', row.revision)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw Error(conflict);
}
