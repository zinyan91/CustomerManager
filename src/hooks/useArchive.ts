import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StorageRepo } from '../types/storageRepo';
import { useAuth } from '../context/AuthContext';
import { listStorageRepos } from '../lib/api/storageReposApi';
import { listDriveFolder, listDriveTree } from '../lib/drive/driveClient';
import { entriesToDocuments } from '../lib/drive/driveDocuments';
import { describeDriveError } from '../lib/drive/driveErrors';
import { readCachedRepos, writeCachedRepos } from '../lib/drive/driveEntriesCache';
import { driveContext } from '../lib/drive/driveToken';
import { entriesUnderFolder, replaceDriveFolderChildren } from '../lib/drive/driveTree';
import type { DriveEntry } from '../lib/drive/driveTypes';
import { classifyArchiveError, type ArchiveStatus } from '../lib/archiveStatus';
import { reposForScope, type StorageScope } from '../lib/storageRepos';
import { runWithTimeout } from '../lib/asyncTimeout';

interface ArchiveListing {
  entries: DriveEntry[];
  loaded: ReadonlyMap<string, number>;
  write: boolean;
}

const EMPTY: ArchiveListing = { entries: [], loaded: new Map(), write: false };

export function useArchive(scope: StorageScope = 'storage', folderPath = '') {
  const { role, user } = useAuth();
  const userId = user?.id ?? null;
  const [allRepos, setAllRepos] = useState<StorageRepo[]>(() => userId ? readCachedRepos(userId) ?? [] : []);
  const [metaStatus, setMetaStatus] = useState<ArchiveStatus>(() => ({ kind: allRepos.length ? 'ready' : 'loading' }));
  const [selectedRepoId, selectRepo] = useState<number | null>(null);
  const [listings, setListings] = useState<ReadonlyMap<string, ArchiveListing>>(new Map());
  const [request, setRequest] = useState<{ key: string; loading: boolean; error?: string }>();
  const [revision, setRevision] = useState(0);

  const reloadRepos = useCallback(async () => {
    setMetaStatus((prev) => prev.kind === 'ready' ? prev : { kind: 'loading' });
    try {
      const repos = await runWithTimeout(signal => listStorageRepos(signal), 20_000, 'Kết nối danh sách kho lưu trữ phản hồi quá chậm. Thử tải lại kho.');
      setAllRepos(repos);
      if (userId) writeCachedRepos(userId, repos);
      setMetaStatus({ kind: 'ready' });
    } catch (err) {
      setMetaStatus((prev) => prev.kind === 'ready' ? prev : classifyArchiveError(err));
    }
  }, [userId]);

  useEffect(() => { void reloadRepos(); }, [reloadRepos]);

  const repos = useMemo(() => reposForScope(allRepos, role, userId, scope), [allRepos, role, userId, scope]);
  const selectedRepo = repos.find((repo) => repo.id === selectedRepoId) ?? repos[0] ?? null;
  const driveRoot = selectedRepo?.repoId ?? null;
  const repoKey = JSON.stringify([userId, driveRoot]);
  const listing = listings.get(repoKey) ?? EMPTY;
  const folderId = folderPath
    ? listing.entries.find((entry) => entry.isFolder && entry.path === folderPath)?.id
    : driveRoot;
  const folderKey = JSON.stringify([repoKey, folderId, folderPath]);
  const loadedAt = folderId ? listing.loaded.get(folderId) ?? null : null;

  useEffect(() => {
    if (!driveRoot || !folderId || folderId.startsWith('temp-') || metaStatus.kind !== 'ready') return;
    const controller = new AbortController();
    setRequest({ key: folderKey, loading: true });
    void runWithTimeout(async (timeoutSignal) => {
      const signal = AbortSignal.any([controller.signal, timeoutSignal]);
      const [files, access] = await Promise.all([listDriveFolder(driveContext, folderId, signal), driveContext.getAccess()]);
      signal.throwIfAborted();
      const children = entriesUnderFolder(files, folderId, folderPath);
      const now = Date.now();
      setListings((prev) => {
        const current = prev.get(repoKey) ?? EMPTY;
        const loaded = new Map(current.loaded).set(folderId, now);
        const entries = replaceDriveFolderChildren(current.entries, folderPath, children);
        const liveIds = new Set(entries.filter((entry) => entry.isFolder).map((entry) => entry.id));
        for (const id of loaded.keys()) if (id !== driveRoot && !liveIds.has(id)) loaded.delete(id);
        return new Map(prev).set(repoKey, { entries, loaded, write: access.access === 'write' });
      });
      setRequest({ key: folderKey, loading: false });
    }, 60_000, 'Kết nối danh sách tệp Google Drive phản hồi quá chậm. Thử tải lại kho.').catch((err) => {
      if (!controller.signal.aborted) setRequest({ key: folderKey, loading: false, error: describeDriveError(err, 'Nạp thư mục') });
    });
    return () => controller.abort();
  }, [driveRoot, folderId, folderKey, folderPath, metaStatus.kind, repoKey, revision]);

  const mutateEntries = useCallback((updater: (prev: readonly DriveEntry[]) => DriveEntry[]) => {
    if (!driveRoot) return;
    setListings((prev) => {
      const current = prev.get(repoKey) ?? EMPTY;
      return new Map(prev).set(repoKey, { ...current, entries: updater(current.entries) });
    });
  }, [driveRoot, repoKey]);

  const reload = useCallback(() => {
    if (metaStatus.kind !== 'ready') return reloadRepos();
    setRevision((prev) => prev + 1);
  }, [metaStatus.kind, reloadRepos]);

  const readFolderEntries = useCallback(async (path: string, recursive = false, signal?: AbortSignal) => {
    const id = path ? listing.entries.find((entry) => entry.isFolder && entry.path === path)?.id : driveRoot;
    if (!id) throw new Error('Không tìm thấy thư mục trong kho đang chọn.');
    return runWithTimeout(async (timeout) => {
      const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
      const read = recursive ? listDriveTree : listDriveFolder;
      return entriesUnderFolder(await read(driveContext, id, requestSignal), id, path);
    }, 60_000, 'Google Drive phản hồi quá chậm khi đọc thư mục.');
  }, [driveRoot, listing.entries]);

  const currentRequest = request?.key === folderKey ? request : undefined;
  const status: ArchiveStatus = metaStatus.kind !== 'ready' ? metaStatus
    : !selectedRepo ? { kind: 'no_repo' }
    : loadedAt !== null ? { kind: 'ready' }
    : currentRequest?.error ? { kind: 'error', message: currentRequest.error }
    : { kind: 'loading' };
  const documents = useMemo(() => driveRoot
    ? entriesToDocuments(listing.entries, driveRoot, new Date().toISOString()) : [], [listing.entries, driveRoot]);
  const folders = useMemo(() => listing.entries.filter((entry) => entry.isFolder).map((entry) => entry.path), [listing.entries]);

  return {
    allRepos, repos, selectedRepo, driveRoot, driveEntries: listing.entries,
    driveWrite: listing.write && status.kind === 'ready',
    selectRepo, documents, folders, mutateEntries, status, reload, reloadRepos,
    readFolderEntries: driveRoot ? readFolderEntries : undefined,
    refreshing: currentRequest?.loading ?? false,
    refreshError: loadedAt !== null ? currentRequest?.error ?? null : null,
    loadedAt,
  };
}
