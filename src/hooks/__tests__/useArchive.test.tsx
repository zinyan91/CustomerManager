// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { StorageRepo } from '../../types/storageRepo';
import type { DriveFile } from '../../lib/drive/driveTypes';

const m = vi.hoisted(() => ({ listRepos: vi.fn(), listFolder: vi.fn(), listTree: vi.fn(), access: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ role: 'master_admin', user: { id: 'u1' } }) }));
vi.mock('../../lib/api/storageReposApi', () => ({ listStorageRepos: m.listRepos }));
vi.mock('../../lib/drive/driveToken', () => ({ driveContext: { getAccess: m.access } }));
vi.mock('../../lib/drive/driveClient', () => ({ listDriveFolder: m.listFolder, listDriveTree: m.listTree }));

import { DRIVE_FOLDER_MIME } from '../../lib/drive/driveTypes';
import { writeCachedRepos } from '../../lib/drive/driveEntriesCache';
import { useArchive } from '../useArchive';

const root = 'shared';
const other = 'mine';
const repo = (over: Partial<StorageRepo>): StorageRepo => ({
  id: 1, name: 'Kho chung', repoId: root, kind: 'shared', assignedUserId: null, createdAt: '', ...over,
});
const file = (id: string, name: string, parents: string[], mimeType = 'application/pdf'): DriveFile => ({
  id, name, parents, mimeType, size: 100, modifiedTime: '', createdTime: '',
});
const folder = (id: string, name: string, parents: string[]) => file(id, name, parents, DRIVE_FOLDER_MIME);
const rootListing = [folder(root, 'Kho chung', []), folder('a', 'Nhánh A', [root]), folder('b', 'Nhánh B', [root]), file('g', 'goc.pdf', [root])];
const branchListing = [folder('a', 'Nhánh A', [root]), folder('sub', 'Nhánh sâu', ['a']), file('f', 'con.pdf', ['a'])];

beforeEach(() => {
  localStorage.clear();
  Object.values(m).forEach((mock) => mock.mockReset());
  m.listRepos.mockResolvedValue([repo({}), repo({ id: 2, name: 'Kho cá nhân', repoId: other, kind: 'personal', assignedUserId: 'u1' })]);
  m.access.mockResolvedValue({ access: 'write' });
  m.listFolder.mockImplementation(async (_ctx, id) => {
    if (id === root) return rootListing;
    if (id === 'a') return branchListing;
    if (id === other) return [folder(other, 'Kho cá nhân', []), file('p', 'rieng.pdf', [other])];
    throw new Error(`Yêu cầu ngoài dự kiến: ${id}`);
  });
});
afterEach(cleanup);

describe('useArchive', () => {
  it('mở kho chỉ đọc cấp đầu, mở nhánh nào chỉ đọc cấp đầu nhánh đó', async () => {
    const { result, rerender } = renderHook((path: string) => useArchive('storage', path), { initialProps: '' });
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    expect(result.current.documents.map((doc) => doc.filePath)).toEqual(['goc.pdf']);
    expect(result.current.folders).toEqual(['Nhánh A', 'Nhánh B']);
    expect(m.listFolder.mock.calls.map(([, id]) => id)).toEqual([root]);

    rerender('Nhánh A');
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    expect(result.current.documents.map((doc) => doc.filePath)).toContain('Nhánh A/con.pdf');
    expect(result.current.folders).toContain('Nhánh A/Nhánh sâu');
    expect(m.listFolder.mock.calls.map(([, id]) => id)).toEqual([root, 'a']);
    expect(m.listTree).not.toHaveBeenCalled();
  });

  it('đổi kho chỉ đọc thư mục gốc đã gán cho kho mới', async () => {
    const { result } = renderHook(() => useArchive());
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    act(() => result.current.selectRepo(2));
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    expect(result.current.documents.map((doc) => doc.filePath)).toEqual(['rieng.pdf']);
    expect(m.listFolder.mock.calls.map(([, id]) => id)).toEqual([root, other]);
    expect(m.listTree).not.toHaveBeenCalled();
  });

  it('bỏ phản hồi của thư mục đã rời và chỉ tải nhánh sâu khi thao tác yêu cầu', async () => {
    const { result, rerender } = renderHook((path: string) => useArchive('storage', path), { initialProps: '' });
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    let finish!: (files: DriveFile[]) => void;
    m.listFolder.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    rerender('Nhánh A');
    await waitFor(() => expect(m.listFolder).toHaveBeenCalledTimes(2));
    const signal = m.listFolder.mock.calls[1][2] as AbortSignal;
    rerender('');
    await act(async () => finish(branchListing));
    expect(signal.aborted).toBe(true);
    expect(result.current.documents.map((doc) => doc.filePath)).toEqual(['goc.pdf']);

    m.listTree.mockResolvedValue(branchListing);
    expect((await result.current.readFolderEntries?.('Nhánh A', true))?.map((entry) => entry.path)).toContain('Nhánh A/con.pdf');
    expect(m.listTree).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'a', expect.any(AbortSignal));
  });

  it('báo lỗi và cho thử lại thư mục khi chưa có danh sách', async () => {
    m.listFolder.mockRejectedValueOnce(new Error('Lỗi Drive'));
    const { result } = renderHook(() => useArchive());
    await waitFor(() => expect(result.current.status).toMatchObject({ kind: 'error', message: expect.stringContaining('Lỗi Drive') }));
    act(() => { void result.current.reload(); });
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    expect(m.listFolder).toHaveBeenCalledTimes(2);
  });

  it('thư mục rỗng là trạng thái hợp lệ và quyền chỉ đọc được giữ', async () => {
    m.listFolder.mockResolvedValueOnce([folder(root, 'Kho chung', [])]);
    m.access.mockResolvedValue({ access: 'read' });
    const { result } = renderHook(() => useArchive());
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    expect(result.current.driveWrite).toBe(false);
    expect(result.current.documents).toEqual([]);
  });

  it('không gọi Drive khi không có kho', async () => {
    m.listRepos.mockResolvedValue([]);
    const { result } = renderHook(() => useArchive());
    await waitFor(() => expect(result.current.status.kind).toBe('no_repo'));
    expect(m.listFolder).not.toHaveBeenCalled();
  });

  it('khi có cache cũ mà listStorageRepos lỗi vẫn báo lỗi thật lên UI thay vì giữ ready im lặng', async () => {
    writeCachedRepos('u1', [repo({})]);
    m.listRepos.mockRejectedValueOnce(new Error('Mất quyền truy cập kho'));
    const { result } = renderHook(() => useArchive());
    await waitFor(() => expect(result.current.status).toMatchObject({
      kind: 'error',
      message: expect.stringContaining('Mất quyền truy cập kho'),
    }));
    act(() => { void result.current.reload(); });
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    expect(m.listRepos).toHaveBeenCalledTimes(2);
  });
});
