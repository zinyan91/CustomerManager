import { importLocalLeases } from './importLocalLeases';
import { supabase } from './supabase';
import type { DossierCommon } from './dossier';

export type DossierKind = 'lease' | 'repair' | 'card' | 'vhtt';
export const cardParts = ['Chủ thẻ', 'Thẻ và chính sách', 'Cán bộ và đơn vị', 'Chứng từ'];
export const repairParts = ['Thông tin và thanh toán', 'Hợp đồng thi công', 'Chứng từ'];
export const leaseParts = ['Thông tin chung', 'Điều khoản hợp đồng'];
export interface SyncedDossier {
  id: string;
  template: string;
  common: DossierCommon;
  specific: Record<string, unknown>;
  part: number;
  saved: number;
  revision: number;
}


type LeaseRecord = {
  id: string;
  revision: number;
  updated_at: string;
  payload: Omit<SyncedDossier, 'id' | 'revision' | 'saved'>;
};
const columns = 'id,revision,updated_at,payload';
const conflict = 'Hồ sơ đã thay đổi hoặc bị xóa. Hãy mở lại từ Tổng quan.';

function decode({id, revision, updated_at, payload}: LeaseRecord): SyncedDossier {
  return {...payload, id, revision, saved: Date.parse(updated_at)};
}

export function dossierStore(owner: string, kind: DossierKind) {
  const tableName = {vhtt: 'docs_vhtt_dossiers', repair: 'docs_repairs', lease: 'docs_leases', card: 'docs_card_dossiers'}[kind];
  async function write(row: SyncedDossier, remove = false) {
    const { id, revision, template, common, specific, part } = row;
    const payload = {template, common, specific, part};
    const table = supabase.from(tableName);
    if (remove) {
      const {data, error} = await table.delete().eq('owner_id', owner).eq('id', id)
        .eq('revision', revision).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw Error(conflict);
      return;
    }
    const query = revision === 0 ? table.insert({id, payload}) :
      table.update({payload, revision: revision + 1}).eq('owner_id', owner).eq('id', id).eq('revision', revision);
    const {data, error} = await query.select(columns).maybeSingle();
    if (error) throw error;
    if (!data) throw Error(conflict);
    return decode(data as LeaseRecord);
  }

  async function list() {
    const rows: SyncedDossier[] = [];
    for (let offset = 0; ; offset += 100) {
      const {data, error} = await supabase.from(tableName).select(columns).eq('owner_id', owner)
        .order('updated_at', {ascending: false}).order('id').range(offset, offset + 99);
      if (error) throw error;
      rows.push(...(data as LeaseRecord[]).map(decode));
      if (data.length < 100) break;
    }
    if (kind === 'lease') await importLocalLeases(owner, rows, write);
    return rows;
  }
  return {list, write};
}
