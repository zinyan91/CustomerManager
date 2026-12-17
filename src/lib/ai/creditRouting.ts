import type { AiAttachment } from '../../types/ai';
import { hasCreditHeading, isCustomerDocument, requestsCustomerScan } from './attachmentIntents';
import { startPdfIndex } from './pdfAttachments';
import { foldSearch } from '../textFold';

export function routeCreditFiles(message: string, files: AiAttachment[]): boolean | Promise<boolean> {
  const request = foldSearch(message);
  if (/^(quet|nhap lieu|ket qua dinh gia|dinh gia|kqdg|to trinh( cap tin dung)?)$/.test(request)) return true;
  if (request && !/^(nhap|doc|lay thong tin|trich xuat)$/.test(request)) {
    return requestsCustomerScan(message);
  }
  const checks = files.map(file => {
    if (isCustomerDocument(file.name) || hasCreditHeading(file.textData ?? '')) return true;
    return startPdfIndex(file)?.heading.then(hasCreditHeading) ?? false;
  });
  return checks.every(check => typeof check === 'boolean')
    ? checks.every(Boolean)
    : Promise.all(checks).then(results => results.every(Boolean));
}
