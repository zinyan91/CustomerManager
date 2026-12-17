import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { useAppraisal } from '../../../hooks/useAppraisal';
import { Button } from '../../ui/Button';
import { AppraisalCustomers } from './AppraisalCustomers';
import { FormPage } from './FormPage';
import { appraisalForms } from './registry';

export default function Appraisal({c}:{c:ReturnType<typeof useAppraisal>}) {
  const Form = appraisalForms[c.form?.id];
  const control = 'rounded-xl border border-line/70 bg-surface/80 px-3 py-2 text-xs';
  return <div>
    <h1 className="px-5 py-4 text-lg font-semibold border-b border-line">{c.form.title}</h1>
    {c.error && <div role="alert" className="p-3 text-neg">{c.error} <Button onClick={c.retry}>Thử lại</Button></div>}
    {c.form && !c.file && !c.error && <p role="status" className="p-4">Đang tải…</p>}
    {c.file && Form && <>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line">
        <div className="min-w-0 w-full lg:w-[calc(50%-1rem)] lg:pr-5">
          <AppraisalCustomers id={c.form.id} customers={c.customers} customerId={c.customerId} choose={c.choose}
            values={c.values} change={c.change}/>
          {c.customerError && <p role="alert" className="text-neg">{c.customerError}</p>}
        </div>
        <Button variant="secondary" aria-label="Trang trước" disabled={c.page === 1} onClick={() => c.setPage(c.page - 1)}><ChevronLeft size={16}/></Button>
        <select className={control} aria-label="Trang" value={c.page} onChange={e => c.setPage(+e.target.value)}>
          {Array.from({ length: c.file.pdf.numPages }, (_, i) => <option key={i} value={i + 1}>Trang {i + 1} / {c.file!.pdf.numPages}</option>)}
        </select>
        <Button variant="secondary" aria-label="Trang sau" disabled={c.page === c.file.pdf.numPages} onClick={() => c.setPage(c.page + 1)}><ChevronRight size={16}/></Button>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" disabled={c.busy} onClick={() => c.download('docx')}>Xuất Word</Button>
          <Button disabled={c.busy} onClick={() => c.download('pdf')}>Xuất PDF</Button>
        </div>
        {c.exportError && <p role="alert" className="w-full text-neg">{c.exportError}</p>}
      </div>
      <div key={c.form.id + c.page} className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-line/60">
        <div className="min-w-0 p-4 sm:p-6 space-y-5 lg:h-[calc(100dvh-310px)] lg:min-h-96 lg:overflow-auto">
          <Form fields={c.fields} values={c.values} change={c.change} focus={c.focus} />
        </div>
        <div className="bg-surface/20 p-4 min-w-0 lg:h-[calc(100dvh-310px)] lg:min-h-96 lg:overflow-auto">
          <FormPage bm06={c.form.id === 'BM06'} focused={c.focused} pdf={c.file.pdf} page={c.page} fields={c.fields} values={c.output} />
        </div>
      </div>
    </>}
  </div>;
}
