import { downloadBlob } from '../download';
import type { OfficialDocFile } from '../../types/officialDoc';
import { fetchDocFileBlob } from './docFiles';
import { zipBlobs } from './formBundle';

/** Tải tệp từ Kho về máy. Ném lỗi tiếng Việt khi hỏng. */
export async function downloadDocFile(file: OfficialDocFile): Promise<void> {
  downloadBlob(await fetchDocFileBlob(file), file.name);
}

/**
 * Tải nhiều tệp của một văn bản về dạng một ZIP, để không phải bấm từng tệp. Tải từng tệp thẳng từ
 * Kho rồi nén trên trình duyệt; một tệp lỗi thì dừng và nói rõ tệp nào, không đưa ZIP thiếu.
 */
export async function downloadDocFilesZip(files: OfficialDocFile[], zipName: string): Promise<void> {
  const inputs = [];
  for (const file of files) inputs.push({ name: file.name, blob: await fetchDocFileBlob(file) });
  downloadBlob(await zipBlobs(inputs), zipName);
}

