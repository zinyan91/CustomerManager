import './docsList.css';
import {FileDown} from 'lucide-react';
import type {DocsState} from '../../../hooks/useDocsWorkspace';
import {Button} from '../../ui/Button';

export function Completed({c}:{c:DocsState}){
  const {rows,loading,error,download,busy}=c.completed;
  return <section className="p-4 sm:p-7">
    <h1 className="text-xl font-bold mb-6">Đã hoàn thành</h1>
    {loading ? <p>Đang tải…</p> : rows.length ? <div className="rounded-xl border border-line bg-panel overflow-x-auto">
      <table className="docs-list w-full text-left text-sm whitespace-nowrap">
        <thead className="border-b border-line bg-surface text-ink-muted text-xs">
          <tr>{['CIF','Tên KH','Tên biểu mẫu','Hoàn thành lúc',''].map(h=><th key={h} className="py-3 px-4">{h}</th>)}</tr>
        </thead>
        <tbody>{rows.map(row=><tr key={row.source_key} className="border-b border-line last:border-0">
          <td className="customer-cif px-4">{row.cif || '—'}</td><td className="customer-name px-4 font-semibold">{row.customer}</td>
          <td className="px-4">{row.label}</td><td className="px-4">{new Date(row.completed_at).toLocaleString('vi-VN')}</td>
          <td className="p-2"><Button variant="ghost" leftIcon={<FileDown size={16}/>} disabled={!!busy} onClick={()=>download(row)}>Tải PDF</Button></td>
        </tr>)}</tbody>
      </table>
    </div> : !error && <p>Chưa có biểu mẫu đã hoàn thành</p>}
  </section>;
}
