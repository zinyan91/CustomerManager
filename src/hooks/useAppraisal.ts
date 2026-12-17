import { applicantOutput } from '../lib/appraisal/bm11Layout';
import { editBM11 } from '../lib/appraisal/bm11';
import { partnerValues, resetPartner, supportsPartner } from '../lib/appraisal/partner';
import { submissionValues } from '../lib/appraisal/submission';
import { bm06Values, editBM06 } from '../lib/appraisal/bm06';
import { loanField } from '../lib/appraisal/bm06Paint';
import { useEffect, useState } from 'react';
import { fetchCustomersStrictAPI } from '../lib/api/customerApi';
import { exportForm } from '../lib/appraisal/exportForm';
import { filterForms, forms } from '../lib/appraisal/forms';
import { customerValues, draftKey } from '../lib/appraisal/customers';
import type { Customer } from '../types';
import type { FormValues } from '../types/appraisal';
import { useAppraisalTemplate } from './useAppraisalTemplate';

export function useAppraisal(enabled=true) {
  const [query, setSearch] = useState('');
  const [selected, setSelected] = useState(forms[0].id);
  const [folder, setFolder] = useState(0);
  const visible = filterForms(query,folder);
  const form = visible.find(f => f.id === selected) ?? visible[0];
  const id = form?.id;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers,setLoadingCustomers]=useState(true);
  const [customerError, setCustomerError] = useState('');
  const [choices, setChoices] = useState<Record<string, number | null>>({});
  const [drafts, setDrafts] = useState<Record<string, FormValues>>({});
  const [focused, focus] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState('');
  const customerId = choices[id] ?? null;
  const key = draftKey(id, customerId);
  const customer = customers.find(c => c.Id === customerId);
  const draft = drafts[key] ?? {};
  const values: FormValues = id === 'BM06' ? bm06Values(draft,customer,customers) : {
    ...customerValues(id,customer), ...partnerValues(id,draft,customer,customers), ...draft, ...submissionValues(id,draft),
  };
  if (id === 'BM07') {
    values['82.0'] = draft['82.0'] ?? values['11.0'] ?? '';
    values['124.0'] = draft['124.0'] ?? values['12.0'] ?? '';
  }
  const output=id==='BM11'?applicantOutput(values):values;
  const solo = supportsPartner(id) && !values.partner;
  const template = useAppraisalTemplate(enabled?id:undefined,solo);
  const fields = template.file?.map.fields.filter(f => f.page === page) ?? [];
  if (id === 'BM06' && page === 1 && fields.length) fields.push(loanField);

  useEffect(() => {
    let cancelled = false;
    fetchCustomersStrictAPI({ includeArchived: false })
      .then(rows => { if (!cancelled) setCustomers(rows); })
      .catch(e => { if (!cancelled) setCustomerError(e.message); }).finally(()=>{if(!cancelled)setLoadingCustomers(false);});
    return () => { cancelled = true; };
  }, []);

  function select(next: string) {
    focus('');
    setSelected(next);
    setFolder(forms.find(f=>f.id===next)?.folder ?? 0);
    setPage(1);
    setExportError('');
  }

  async function download(type: 'pdf' | 'docx') {
    if (!template.file || busy) return;
    setBusy(true);
    setExportError('');
    try {
      await exportForm(template.file.map, type, output, template.file.source);
    } catch (e) {
      setExportError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return {
    ...template, form, visible, query, folder,
    openFolder: (next:number) => { setSearch(''); setFolder(next); select(forms.find(f=>f.folder===next)!.id); }, select, busy, download, page, setPage, fields, values, output, exportError,
    includeCustomer:(person:Customer)=>setCustomers(old=>[person,...old.filter(c=>c.Id!==person.Id)]),
    customers, loadingCustomers, customerId, customerError, focused, focus,
    choose: (next: number | null) => {
      if (next !== null) {
        const target = draftKey(id,next);
        setDrafts(prev => ({ ...prev, [target]: { date: draft.date, unit: values.unit, ...prev[target] } }));
      }
      setChoices(prev => ({ ...prev, [id]: next }));
    },
    change: (field: string, value: string) => setDrafts(prev => ({ ...prev, [key]: field === 'spouse' ? resetPartner(id,prev[key] ?? {},value) : id === 'BM11' ? editBM11(prev[key] ?? {},field,value) : id === 'BM06' ? editBM06(prev[key] ?? {},field,value) : { ...prev[key], [field]: value } })),
    setQuery: (next: string) => { setSearch(next); focus(''); setPage(1); setExportError(''); },
  };
}
