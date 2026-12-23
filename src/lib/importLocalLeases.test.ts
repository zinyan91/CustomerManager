// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { importLocalLeases } from './importLocalLeases';
import { emptyCommon } from './dossier';
import type { SyncedDossier } from './dossierStore';

it('chỉ chuyển bản nháp của chủ tài khoản, thử lại khi lỗi và không tạo lại sau khi xóa', async () => {
  const row: SyncedDossier = {id: 'a', common: emptyCommon(), template: 'lease_mb', specific: {}, part: 1, saved: 1, revision: 0};
  const key = 'felix.docs.lease.v1.one.a';
  localStorage.setItem(key, JSON.stringify(row));
  const save = vi.fn(async (data: SyncedDossier) => ({...data, revision: 1}));
  await importLocalLeases('two', [], save);
  expect(save).not.toHaveBeenCalled();
  save.mockRejectedValueOnce(Error('offline'));
  await expect(importLocalLeases('one', [], save)).rejects.toThrow('offline');
  const rows: SyncedDossier[] = [];
  await importLocalLeases('one', rows, save);
  expect(rows).toEqual([{...row, revision: 1}]);
  await importLocalLeases('one', [], save);
  expect(save).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem(key)).toBeTruthy();
  localStorage.clear();
});
