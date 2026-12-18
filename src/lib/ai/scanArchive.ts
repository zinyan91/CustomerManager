import { listStorageRepos } from '../api/storageReposApi';
import { fetchCustomersStrictAPI } from '../api/customerApi';
import { reposForScope } from '../storageRepos';
import { downloadDriveBlob, listDriveTree } from '../drive/driveClient';
import { buildRepoEntries } from '../drive/driveTree';
import { driveContext } from '../drive/driveToken';
import { archiveIdentity, matchesArchivePath } from './archiveSearch';
import { inspectCreditFile, type CreditInput } from './creditRouting';
import { fileToAiAttachment, isSupportedAiAttachmentFile } from './fileToAttachment';
import { fileToSpreadsheetAttachment, isSpreadsheetFile } from './spreadsheetText';
import { fileToWordAttachment, isDocxFile } from './wordText';

const message = (err: unknown) => err instanceof Error ? err.message : String(err);

export async function scanArchive(query: string, role: string | null | undefined, userId: string,
  model: string, stopped: () => boolean, progress: (text: string) => void) {
  const repos = reposForScope(await listStorageRepos(), role, userId, 'storage');
  if (!repos.length) throw new Error('Tài khoản chưa có kho lưu trữ được cấp quyền.');
  const identity = archiveIdentity(query, await fetchCustomersStrictAPI({ includeArchived: false }));
  const seen = new Set<string>();
  const drafts: CreditInput[] = [];
  const notes: string[] = [];
  for (const repo of repos) {
    if (stopped()) break;
    progress('Đang tìm trong ' + repo.name + '…');
    try {
      const tree = buildRepoEntries(await listDriveTree(driveContext, repo.repoId), repo.repoId);
      for (const entry of tree) {
        if (stopped()) break;
        if (entry.isFolder || seen.has(entry.id) || !matchesArchivePath(entry.path, identity)) continue;
        seen.add(entry.id);
        const label = repo.name + ' / ' + entry.path;
        progress('Đang kiểm tra ' + label);
        try {
          const meta = { name: entry.name, type: entry.mimeType };
          if (!isSupportedAiAttachmentFile(meta) && !isDocxFile(meta) && !isSpreadsheetFile(meta)) {
            notes.push(label + ' — định dạng chưa hỗ trợ');
            continue;
          }
          if (entry.size > 50_000_000) throw new Error('Tệp vượt 50 MB.');
          const blob = await downloadDriveBlob(driveContext, entry.id, entry.nativeMimeType);
          if (stopped()) break;
          const file = new File([blob], entry.name, { type: entry.mimeType || blob.type });
          const attachment = await (isDocxFile(file) ? fileToWordAttachment(file)
            : isSpreadsheetFile(file) ? fileToSpreadsheetAttachment(file) : fileToAiAttachment(file));
          const draft = await inspectCreditFile('Đối chiếu hồ sơ để cập nhật khách hàng trong CRM', attachment, model);
          if (draft) drafts.push(draft);
          else notes.push(label + ' — chưa nhận diện được hồ sơ cần nhập');
        } catch (err) {
          notes.push(label + ' — ' + message(err));
        }
      }
    } catch (err) {
      notes.push(repo.name + ' — ' + message(err));
    }
  }
  const summary = seen.size ? 'Tìm thấy ' + seen.size + ' tệp. Đã chuyển ' + drafts.length + ' tệp sang bước lập bản nháp.'
    : notes.length ? 'Chưa tìm thấy hồ sơ trong phần kho đã kiểm tra.' : 'Không tìm thấy tệp hoặc thư mục khớp tên hay CIF trong các kho được cấp quyền.';
  return { drafts, summary: [summary, ...notes].join('\n') };
}
