import type { DispatchDocument } from '../../types/dispatch';
import { resolveFileDownloadUrl } from '../dispatch/dispatchStorage';
import { fileToSpreadsheetAttachment, isSpreadsheetFile } from './spreadsheetText';
import { MAX_READ_BYTES } from './docReader';
import { fileToAiAttachment, resolveMimeType } from './fileToAttachment';

const MAX_ARCHIVE_PDF_BYTES = 50_000_000;

export async function readArchiveFile(fileUrl: string, fileName: string, mimeType: string, fileSize: number) {
  if (!fileUrl) throw new Error('Không tìm thấy đường dẫn tệp trong kho.');
  const isPdf = resolveMimeType({ name: fileName, type: mimeType }) === 'application/pdf';
  const maxBytes = isPdf ? MAX_ARCHIVE_PDF_BYTES : MAX_READ_BYTES;
  const oversizeMessage = isPdf ? 'PDF vượt giới hạn 50 MB để AI đọc.' : 'Tệp vượt giới hạn 12 MB để AI đọc.';
  if (fileSize > maxBytes) throw new Error(oversizeMessage);
  const response = await fetch(fileUrl);
  if (!response.ok) throw new Error(`Không đọc được tệp (${response.status}).`);
  const blob = await response.blob();
  if (blob.size > maxBytes) throw new Error(oversizeMessage);
  const file = new File([blob], fileName, { type: mimeType });
  return isSpreadsheetFile(file) ? fileToSpreadsheetAttachment(file) : fileToAiAttachment(file);
}

export async function readSelectedDocument(doc: DispatchDocument) {
  const url = await resolveFileDownloadUrl(doc);
  try {
    return await readArchiveFile(url, doc.fileName || doc.title, doc.fileType, doc.fileSize);
  } finally {
    if (doc.storageProvider === 'drive' && url.startsWith('blob:')) URL.revokeObjectURL(url);
  }
}
