import { supabase } from '../supabase';

const pending = new Map<string, Promise<void>>();

function previousSelection(userId: string): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem('income-hidden:' + userId) ?? '[]');
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function loadIncomeVisibility(userId: string): Promise<string[]> {
  if (!userId) return [];
  await pending.get(userId);
  const { data, error } = await supabase.from('IncomeVisibility').select('Hidden').eq('UserId', userId).maybeSingle();
  if (error) throw error;
  if (data) return data.Hidden;
  const hidden = previousSelection(userId);
  if (hidden.length) {
    const result = await supabase.from('IncomeVisibility').upsert(
      { UserId: userId, Hidden: hidden }, { onConflict: 'UserId', ignoreDuplicates: true },
    );
    if (result.error) throw result.error;
  }
  return hidden;
}

export function saveIncomeVisibility(userId: string, hidden: string[]) {
  const write = async () => {
    const { error } = await supabase.from('IncomeVisibility').upsert({ UserId: userId, Hidden: hidden });
    if (error) throw error;
  };
  const previous = pending.get(userId);
  const next = previous ? previous.then(write, write) : write();
  pending.set(userId, next);
  const finish = () => {
    if (pending.get(userId) === next) pending.delete(userId);
  };
  void next.then(finish, finish);
  return next;
}
