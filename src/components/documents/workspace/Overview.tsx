import { FilePenLine, Plus,Eye,Pencil,Trash2 } from 'lucide-react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import {formTitle,proposalParts} from '../../../lib/appraisal/reportParts';
import { Button } from '../../ui/Button';

export function Overview({c}:{c:DocsState}){
  return <div className="p-4 sm:p-7">
    <header className="flex items-center justify-between gap-3 mb-6">
      <h1 className="text-xl font-bold">Tổng quan</h1>
      <Button className="h-10 shrink-0 whitespace-nowrap rounded-lg! px-4! text-sm! flex-row! flex-nowrap!" leftIcon={<Plus size={17}/>} onClick={()=>c.openForm('BM11')}>Tạo mới</Button>
    </header>
    <section className="rounded-xl border border-line bg-panel">
      <h2 className="p-5 font-semibold text-base">Biểu mẫu đang soạn</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="border-y border-line bg-surface text-ink-muted text-xs">
            <tr>{['Khách hàng','Biểu mẫu','Phần đang nhập','Lưu lần cuối','Thao tác'].map(h=><th className="py-3 px-5" key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>{c.rows.map(row=><tr key={row.id} className="border-b border-line last:border-0 hover:bg-surface">
            <td className="px-5 py-4"><strong>{row.name}</strong><div className="text-xs text-ink-muted">{row.cif || 'Khách hàng mới'}</div></td>
            <td className="px-5">{formTitle(row.form??'BM11')}</td><td className="px-5">{proposalParts(row).tabs[proposalParts(row).index].title}</td>
            <td className="px-5">{new Date(row.saved).toLocaleString('vi-VN')}</td>
            <td className="px-4"><div className="flex">
              <Button leftIcon={<Eye size={16}/>} variant="ghost" onClick={()=>c.navigate('view',row)}>Xem</Button>
              <Button leftIcon={<Pencil size={16}/>} variant="ghost" onClick={()=>c.navigate('edit',row)}>Sửa</Button>
              <Button leftIcon={<Trash2 size={16}/>} variant="ghost" className="text-neg!" onClick={()=>c.remove(row)}>Xóa</Button>
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>
      {c.legacy.loadingCustomers?<p className="p-5">Đang tải…</p>:!c.rows.length && !c.error && !c.legacy.customerError && <div className="grid justify-items-center gap-4 py-16 text-ink-muted">
        <FilePenLine size={32}/><p>Chưa có biểu mẫu đang soạn</p>
      </div>}
    </section>
  </div>;
}
