import type { Customer } from '../../types';
import { supabase } from '../supabase';
import { applyOwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';

export async function saveAiCustomer(values: Partial<Customer>, current?: Customer): Promise<Customer> {
  if (!current) {
    const { data: { session }, error: authError } = await supabase.auth.getSession();
    if (authError) throw authError;
    if (!session) throw new Error('Vui lòng đăng nhập lại.');
    const { data, error } = await supabase.from('Customers')
      .insert({ ...values, OwnerId: session.user.id }).select().single();
    if (error) throw error;
    return data;
  }

  let query = applyOwnerScope(supabase.from('Customers').update(values), getActiveOwnerScope())
    .eq('Id', current.Id).eq('FullName', current.FullName);
  for (const key of new Set(['CifKh', 'NationalId', ...Object.keys(values)])) {
    const before = current[key as keyof Customer];
    query = before == null ? query.is(key, null) : query.eq(key, before);
  }
  const { data, error } = await query.select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Hồ sơ đã thay đổi. Vui lòng lập lại đề xuất.');
  return data;
}
