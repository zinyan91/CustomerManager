import {loadRoboto} from '../lib/docsRoboto';
import { useDocsFont } from './useDocsFont';
import { applicantFields } from '../lib/appraisal/bm11Layout';
import { soloFields } from '../lib/appraisal/partner';
import { useEffect, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { readTemplate } from '../lib/appraisal/readTemplate';
import type { TemplateMap } from '../types/appraisal';

GlobalWorkerOptions.workerSrc = workerUrl;

interface OpenForm {
  font:string;
  solo:boolean;
  pdf: PDFDocumentProxy;
  source: Uint8Array;
  map: TemplateMap;
}

export function useAppraisalTemplate(id: string | undefined, solo=false) {
  const font = useDocsFont();
  const [file, setFile] = useState<OpenForm>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<typeof getDocument> | undefined;
    setFile(undefined);
    setError('');
    if (id) void Promise.all([readTemplate(id+(solo?'-solo':'')+(font==='original'||font==='roboto'?'':'-'+font), 'pdf'), readTemplate(id, 'json'),font==='roboto'?loadRoboto():undefined]).then(async ([source, data]) => {
      if (cancelled) return;
      const map: TemplateMap = JSON.parse(new TextDecoder().decode(data));
      if (map.id !== id) throw Error('Sai mã biểu mẫu ' + id);
      if (solo) map.fields = soloFields(id,map.fields);
      if (id==='BM11') map.fields=applicantFields(map.fields,solo);
      task = getDocument({ data: source.slice(), useSystemFonts: true });
      const pdf = await task.promise;
      if (!cancelled) setFile({ font, solo, map, pdf, source });
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; void task?.destroy(); };
  }, [id, version, solo, font]);
  return { file: file?.map.id === id && file?.solo===solo && file.font===font ? file : undefined, error, retry: () => setVersion(v => v + 1) };
}
