import { useMemo } from 'react';
import { useConfirm } from '../context/ConfirmContext';
import { useArchive } from './useArchive';
import { useArchiveUpload, type DriveUploadTarget } from './useArchiveUpload';
import { useDriveOps, type DriveOpsTarget } from './useDriveOps';
import { useFolderZipDownload, type ZipTarget } from './useFolderZipDownload';
import { useStorageClipboard } from './useStorageClipboard';
import { resolveFileDownloadUrl, joinArchivePath } from '../lib/dispatch/dispatchStorage';
import { repoLabel } from '../lib/storageRepos';
import { planFolderZip, suggestedZipFileName } from '../lib/dispatch/folderZipPlan';
import { buildClip, planClipZip, topKey, type ClipTop } from '../lib/storageClipboard';
import { driveContext } from '../lib/drive/driveToken';
import { driveOpenEntry } from '../lib/drive/driveZip';
import { entriesToDocuments } from '../lib/drive/driveDocuments';
import { upsertRepoEntries } from '../lib/drive/driveTree';
import { folderIdMap, indexEntries } from '../lib/drive/driveOps';
import { itemsFromFileList, type UploadItem } from '../lib/uploadItems';
import type { DispatchDocument } from '../types/dispatch';

interface Options {
  archive: ReturnType<typeof useArchive>;
  selectedFolder: string;
  setSelectedFolder: (path: string) => void;
  setDriveDialog: (dialog: null) => void;
  setActionError: (error: string | null) => void;
  canUpload: boolean;
  canDelete: boolean;
  userId: string | null;
}

export function useStorageActions({ archive, selectedFolder, setSelectedFolder,
  setDriveDialog, setActionError, canUpload, canDelete, userId }: Options) {
  const { selectedRepo, driveRoot, driveEntries, documents, reload, mutateEntries, readFolderEntries } = archive;
  const confirm = useConfirm();
  const driveUploadTarget = useMemo<DriveUploadTarget | null>(
    () =>
      driveRoot
        ? { ctx: driveContext, rootId: driveRoot, existingPaths: (driveEntries ?? []).map((e) => e.path), folderIds: folderIdMap(driveEntries ?? []), entries: driveEntries ?? [] }
        : null,
    [driveRoot, driveEntries]
  );
  const driveOpsTarget = useMemo<DriveOpsTarget | null>(
    () => (driveRoot ? { ctx: driveContext, rootId: driveRoot, entries: driveEntries ?? [] } : null),
    [driveRoot, driveEntries]
  );
  const upload = useArchiveUpload(driveUploadTarget, reload, mutateEntries);
  const driveOps = useDriveOps(driveOpsTarget, reload, mutateEntries);
  const zipDl = useFolderZipDownload();
  const clipboard = useStorageClipboard();
  const zipTarget = useMemo<ZipTarget>(() => ({ openEntry: driveOpenEntry(driveContext) }), []);
  const targetFolder = joinArchivePath(selectedFolder);

  const startUpload = async (items: UploadItem[]) => {
    if (!canUpload) {
      setActionError('Bạn không có quyền tải lên kho này.');
      return;
    }
    setActionError(null);
    try {
      const branches = readFolderEntries && driveUploadTarget
        ? [...new Set(items.filter((item) => item.relativePath.includes('/')).map((item) => joinArchivePath(targetFolder, item.relativePath.split('/')[0])))]
          .flatMap((path) => driveEntries.filter((entry) => entry.isFolder && entry.path.toLowerCase() === path.toLowerCase()))
        : [];
      if (!readFolderEntries || !driveUploadTarget || branches.length === 0) {
        await upload.upload(items, targetFolder);
        return;
      }
      const extra = await Promise.all(branches.map((branch) => readFolderEntries(branch.path, true)));
      const entries = upsertRepoEntries(driveEntries ?? [], extra.flat());
      const prepared = { ...driveUploadTarget, entries, existingPaths: entries.map((entry) => entry.path), folderIds: folderIdMap(entries) };
      await upload.upload(items, targetFolder, prepared);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const items = itemsFromFileList(input.files ?? []);
    input.value = '';
    if (items.length > 0) void startUpload(items);
  };

  const handleDeleteFile = (doc: DispatchDocument) => handleTrash([topOfDoc(doc)]);

  // Phải chạy đồng bộ trong sự kiện click: hộp "Lưu thành" cần user activation
  const handleDownloadFolder = (folderPath: string) => {
    setActionError(null);
    try {
      const rootLabel = selectedRepo ? repoLabel(selectedRepo, userId) : 'Kho';
      if (readFolderEntries) {
        zipDl.start({
          fileName: suggestedZipFileName(folderPath.split('/').pop() || rootLabel),
          load: async (signal) => {
            const entries = await readFolderEntries(folderPath, true, signal);
            return planFolderZip(entriesToDocuments(entries, driveRoot ?? '', new Date().toISOString()), folderPath, rootLabel);
          },
        }, zipTarget);
      } else zipDl.start(planFolderZip(documents, folderPath, rootLabel), zipTarget);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không nén được thư mục.');
    }
  };

  const handleDownload = async (doc: DispatchDocument) => {
    setActionError(null);
    try {
      const url = await resolveFileDownloadUrl(doc);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể tải tệp tin.');
    }
  };

  const selectedTops = useMemo(() => [...clipboard.selected.values()], [clipboard.selected]);

  const topOfDoc = (doc: DispatchDocument): ClipTop => ({ kind: 'file', path: doc.filePath || joinArchivePath(doc.folderPath, doc.fileName), name: doc.fileName });
  const topOfFolder = (f: { path: string; name: string }): ClipTop => ({ kind: 'folder', path: f.path, name: f.name });
  // Bấm vào mục đang được chọn thì thao tác áp cho cả nhóm đã chọn; mục khác thì chỉ cho riêng nó
  const actionTops = (top: ClipTop): ClipTop[] => (clipboard.selected.has(topKey(top)) ? selectedTops : [top]);

  const readSelectedDocuments = async (tops: ClipTop[], signal?: AbortSignal) => {
    if (!readFolderEntries) return documents;
    const filePaths = new Set<string | undefined>(tops.filter((top) => top.kind === 'file').map((top) => top.path));
    const branches = await Promise.all(tops.filter((top) => top.kind === 'folder').map((top) => readFolderEntries(top.path, true, signal)));
    return [...documents.filter((doc) => filePaths.has(doc.filePath)), ...entriesToDocuments(branches.flat(), driveRoot ?? '', new Date().toISOString())];
  };

  const handleCopy = async (tops: ClipTop[]) => {
    if (!selectedRepo) return;
    try {
      const source = readFolderEntries && tops.some((top) => top.kind === 'folder') ? await readSelectedDocuments(tops) : documents;
      if (clipboard.copy(selectedRepo.repoId, source, tops)) setActionError(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handlePaste = async (destFolder: string) => {
    if (!selectedRepo || !clipboard.clip) return;
    if (!canUpload) {
      setActionError('Bạn không có quyền tải lên kho này.');
      return;
    }
    setActionError(null);
    try {
      const destDocs = readFolderEntries
        ? (await readFolderEntries(destFolder)).map((entry) => ({ filePath: entry.isFolder ? `${entry.path}/.keep` : entry.path }))
        : documents;
      await clipboard.paste({
        destRepoId: selectedRepo.repoId,
        destFolder,
        destDocs,
        serverCopy: (plan, folder) => driveOps.copyPlan(plan, folder),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const prepareDestination = async (path: string) => readFolderEntries
    ? indexEntries(upsertRepoEntries(driveEntries, await readFolderEntries(path)))
    : undefined;

  // Chọn một thư mục đang mở mà bị đổi tên, di chuyển hay xóa thì quay về gốc, kẻo đứng ở thư mục không còn
  const leaveFolderIfAffected = (paths: readonly string[]) => {
    const cur = selectedFolder.toLowerCase();
    if (paths.some((p) => cur === p.toLowerCase() || cur.startsWith(`${p.toLowerCase()}/`))) setSelectedFolder('');
  };

  const createDriveFolder = async (parent: string, name: string): Promise<string | null> => {
    setActionError(null);
    const validationIndex = await prepareDestination(parent).catch((err) => err instanceof Error ? err.message : String(err));
    if (typeof validationIndex === 'string') return validationIndex;
    let closedEarly = false;
    const prevFolder = selectedFolder;
    const failure = await driveOps.createFolder(parent, name, () => {
      closedEarly = true;
      setDriveDialog(null);
      setSelectedFolder(joinArchivePath(parent, name.trim()));
    }, validationIndex);
    if (failure) {
      if (closedEarly) {
        setSelectedFolder(prevFolder);
        setActionError(failure);
        return null;
      }
      return failure;
    }
    if (!closedEarly) setSelectedFolder(joinArchivePath(parent, name.trim()));
    return null;
  };

  const handleTreeCreateDriveFolder = async (parent: string, name: string) => {
    setActionError(null);
    const failure = await createDriveFolder(parent, name);
    if (failure) setActionError(failure);
  };

  const handleTrash = async (tops: ClipTop[]) => {
    if (!canDelete) {
      setActionError('Bạn không có quyền xóa trong kho này.');
      return;
    }
    const only = tops.length === 1 ? tops[0] : null;
    const question = !only
      ? `Xóa ${tops.length} mục đã chọn?`
      : only.kind === 'folder'
        ? `Xóa thư mục "${only.name}" cùng toàn bộ nội dung bên trong?`
        : `Xóa tệp "${only.name}"?`;
    const ok = await confirm({ title: 'Xóa', message: `${question} Mục bị xóa nằm trong thùng rác của Google Drive, khôi phục được tại đó.`, confirmText: 'Xóa', tone: 'danger' });
    if (!ok) return;
    setActionError(null);
    const affectedFolders = tops.filter((t) => t.kind === 'folder').map((t) => t.path);
    const failure = await driveOps.trash(tops.map((t) => t.path), () => {
      leaveFolderIfAffected(affectedFolders);
      clipboard.clearSelection();
    });
    if (failure) setActionError(failure);
  };

  const renameDriveItem = async (path: string, newName: string): Promise<string | null> => {
    setActionError(null);
    let closedEarly = false;
    const failure = await driveOps.rename(path, newName, () => {
      closedEarly = true;
      setDriveDialog(null);
      leaveFolderIfAffected([path]);
      clipboard.clearSelection();
    });
    if (failure) {
      if (closedEarly) {
        setActionError(failure);
        return null;
      }
      return failure;
    }
    return null;
  };

  const moveDriveItems = async (paths: string[], dest: string): Promise<string | null> => {
    setActionError(null);
    const validationIndex = await prepareDestination(dest).catch((err) => err instanceof Error ? err.message : String(err));
    if (typeof validationIndex === 'string') return validationIndex;
    let closedEarly = false;
    const failure = await driveOps.move(paths, dest, () => {
      closedEarly = true;
      setDriveDialog(null);
      leaveFolderIfAffected(paths);
      clipboard.clearSelection();
    }, validationIndex);
    if (failure) {
      if (closedEarly) {
        setActionError(failure);
        return null;
      }
      return failure;
    }
    return null;
  };

  // Phải chạy đồng bộ trong sự kiện click: hộp "Lưu thành" cần user activation
  const handleDownloadTops = (tops: ClipTop[]) => {
    if (!selectedRepo) return;
    if (tops.length === 1 && tops[0].kind === 'folder') {
      handleDownloadFolder(tops[0].path);
      return;
    }
    if (tops.length === 1) {
      const doc = documents.find((d) => (d.filePath || joinArchivePath(d.folderPath, d.fileName)) === tops[0].path);
      if (doc) void handleDownload(doc);
      return;
    }
    setActionError(null);
    try {
      const rootLabel = selectedFolder ? selectedFolder.split('/').pop()! : selectedRepo ? repoLabel(selectedRepo, userId) : 'Kho';
      if (readFolderEntries && tops.some((top) => top.kind === 'folder')) {
        zipDl.start({
          fileName: suggestedZipFileName(rootLabel),
          load: async (signal) => planClipZip(buildClip(selectedRepo.repoId, await readSelectedDocuments(tops, signal), tops), rootLabel),
        }, zipTarget);
      } else zipDl.start(planClipZip(buildClip(selectedRepo.repoId, documents, tops), rootLabel), zipTarget);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không nén được các mục đã chọn.');
    }
  };

  return {
    upload, driveOps, zipDl, clipboard, startUpload, handlePick, handleDeleteFile, handleDownloadFolder,
    handleDownload, handleCopy, handlePaste, createDriveFolder, handleTreeCreateDriveFolder, handleTrash,
    renameDriveItem, moveDriveItems, handleDownloadTops, topOfDoc, topOfFolder, actionTops, selectedTops,
  };
}
