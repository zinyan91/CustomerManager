// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { scanArchive } from '../scanArchive';
import { DRIVE_FOLDER_MIME } from '../../drive/driveTypes';

const m = vi.hoisted(() => ({ tree: vi.fn(), download: vi.fn(), inspect: vi.fn() }));
vi.mock('../../drive/driveClient', () => ({ listDriveTree: m.tree, downloadDriveBlob: m.download }));
vi.mock('../../drive/driveToken', () => ({ driveContext: {} }));
vi.mock('../../api/storageReposApi', () => ({ listStorageRepos: async () => [
  { kind: 'shared', name: 'Chung', repoId: 'root' },
  { kind: 'personal', name: 'Khác', assignedUserId: 'other', repoId: 'private' },
] }));
vi.mock('../../api/customerApi', () => ({ fetchCustomersStrictAPI: async () => [] }));
vi.mock('../creditRouting', () => ({ inspectCreditFile: m.inspect }));

it('chỉ đọc tệp trong nhánh khớp, giữ tệp thành công khi một tệp lỗi', async () => {
  const entry = (id: string, parent: string, name: string, mimeType = 'application/pdf') =>
    ({ id, parents: [parent], name, mimeType, size: 3, createdTime: '', modifiedTime: '' });
  m.tree.mockResolvedValue([
    entry('a', 'root', 'DANH_THI_YEN_PHUONG', DRIVE_FOLDER_MIME),
    entry('b', 'a', '2026', DRIVE_FOLDER_MIME),
    entry('x', 'root', 'CCCD.pdf'), entry('y', 'b', 'scan.pdf'), entry('z', 'b', 'loi.pdf'),
  ]);
  m.download.mockImplementation(async (_, id) => {
    if (id === 'z') throw new Error('HTTP 403');
    return new Blob(['pdf']);
  });
  m.inspect.mockImplementation(async (_, file) => file);
  const result = await scanArchive('danh thi yen phuong', 'user', 'me', 'model', () => false, vi.fn());
  expect(m.tree).toHaveBeenCalledTimes(1);
  expect(m.download).toHaveBeenCalledTimes(2);
  expect(result.drafts).toMatchObject([{ name: 'scan.pdf', base64Data: 'cGRm' }]);
  expect(result.summary).toContain('HTTP 403');
});
