import type { Lease } from './leaseStore';

export async function importLocalLeases(owner: string, rows: Lease[], save: (row: Lease) => Promise<Lease | undefined>) {
  const prefix = 'felix.docs.lease.v1.' + owner + '.';
  for (const key of Object.keys(localStorage).filter(key => key.startsWith(prefix))) {
    const raw = localStorage.getItem(key);
    if (!raw || localStorage.getItem('synced.' + key)) continue;
    const row: Lease = JSON.parse(raw);
    if (!row.id || prefix + row.id !== key) throw Error('Không đọc được bản nháp cho thuê.');
    if (!rows.some(r => r.id === row.id)) {
      const saved = await save({...row, revision: 0});
      if (!saved) throw Error('Chưa đồng bộ được hợp đồng cho thuê.');
      rows.push(saved);
    }
    localStorage.setItem('synced.' + key, '1');
  }
}
