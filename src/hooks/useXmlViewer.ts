import { useRef, useState } from 'react';
import { parseXmlReport, type XmlReport } from '../lib/xmlReport';
import { renderTaxForm } from '../lib/taxXml/render';
import { printHtmlDoc } from '../lib/printHtmlDoc';
import { downloadBytes } from '../lib/xlsExport';
import { MIME_XLSX } from '../lib/xlsxWriter';
import { taxTemplates } from '../lib/taxXml/registry';

export function useXmlViewer() {
  const [report, setReport] = useState<XmlReport>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const version = useRef(0);
  const html = report?.form ? renderTaxForm(report.form) : '';
  function close() {
    version.current++;
    setReport(undefined);
    setError('');
    setBusy(false);
  }
  async function open(file: File) {
    close();
    const id = version.current;
    setBusy(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Tệp XML vượt quá 10 MB.');
      const bytes = await file.arrayBuffer();
      if (id !== version.current) return;
      const xml = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      setReport(parseXmlReport(xml));
    } catch (e) {
      if (id === version.current)
        setError('Không đọc được XML. ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      if (id === version.current) setBusy(false);
    }
  }
  async function excel() {
    if (!report?.form) return;
    const id = version.current;
    setBusy(true);
    setError('');
    try {
      const { fillTaxWorkbook } = await import('../lib/taxXml/excel');
      const res = await fetch(taxTemplates[report.form.kind].excel);
      if (!res.ok) throw new Error('Không tải được mẫu HTKK. HTTP ' + res.status);
      const bytes = await fillTaxWorkbook(await res.arrayBuffer(), report.form);
      if (id === version.current) downloadBytes(bytes, taxTemplates[report.form.kind].file, MIME_XLSX);
    } catch (e) {
      if (id === version.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (id === version.current) setBusy(false);
    }
  }
  function print() {
    if (html && !printHtmlDoc(html)) setError('Không mở được hộp thoại in.');
  }
  return {
    title: report?.form ? taxTemplates[report.form.kind].title : report?.title || 'Xem XML',
    input,
    open,
    close,
    busy,
    error,
    report,
    html,
    excel,
    print,
  };
}
