import { supabase } from '../supabase';
import { normalizeDisabledFeatures, normalizeModules, type ModuleId } from '../modules';
import { allPages } from './paging';

const MISSING_TABLE_CODES = ['PGRST205', '42P01'];

function failure(action: string, error: { code?: string; message: string }): Error {
  if (error.code && MISSING_TABLE_CODES.includes(error.code)) {
    return new Error('Chưa áp migration 65_user_modules.sql trên Supabase.');
  }
  return new Error(`${action}: ${error.message}`);
}

export interface UserAccess {
  modules: ModuleId[];
  disabledFeatures: string[];
}

function readAccess(row: { Modules?: unknown; DisabledFeatures?: unknown }): UserAccess {
  return { modules: normalizeModules(row.Modules), disabledFeatures: normalizeDisabledFeatures(row.DisabledFeatures) };
}

export async function fetchOwnAccess(userId: string): Promise<UserAccess | null> {
  const { data, error } = await supabase.from('UserModules').select('*').eq('UserId', userId).maybeSingle();
  if (error) throw failure('Không nạp được quyền module', error);
  return data ? readAccess(data) : null;
}

export async function fetchAllUserAccess(): Promise<Record<string, UserAccess>> {
  const rows = await allPages<{ UserId: string; Modules: unknown; DisabledFeatures?: unknown }>(async (from, to) => {
    const { data, error } = await supabase.from('UserModules').select('*').order('UserId').range(from, to);
    if (error) throw failure('Không nạp được quyền chức năng', error);
    return { data, error: null };
  });
  return Object.fromEntries(rows.map(row => [row.UserId, readAccess(row)]));
}

export async function saveUserModules(userId: string, modules: readonly ModuleId[], updatedBy: string, disabledFeatures?: readonly string[]): Promise<void> {
  const { error } = await supabase.from('UserModules').upsert({
    UserId: userId,
    Modules: normalizeModules(modules),
    ...(disabledFeatures === undefined ? {} : { DisabledFeatures: normalizeDisabledFeatures(disabledFeatures) }),
    UpdatedAt: new Date().toISOString(),
    UpdatedBy: updatedBy,
  });
  if (error) throw failure('Không lưu được quyền chức năng', error);
}
