import { ArrowLeft, Eye, Pencil, Save } from 'lucide-react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { leaseParts, type Lease } from '../../../lib/leaseStore';
import { UI } from '../../../lib/uiClasses';
import { Button } from '../../ui/Button';
import { DocumentPreview } from '../DocumentPreview';
import { CommonInfoForm } from '../dossier/CommonInfoForm';
import { SPECIFIC_FORM_BY_ID } from '../dossier/specificForms';
import { TEMPLATE_BY_ID } from '../registry/templates';
import { ProposalTabs } from './ProposalTabs';

const tabs = leaseParts.map((title, index) => ({ title, id: index + 1 }));

export function LeaseEditor({ c, row }: { c: DocsState; row: Lease }) {
  const { lease } = c;
  const { common, specific, template, part } = row;
  const form = TEMPLATE_BY_ID[template];
  const Fields = SPECIFIC_FORM_BY_ID[template];
  const patchCommon = (change: Partial<Lease['common']>) => lease.patch({ common: change });
  return (
    <div className="proposal-editor">
      <header className="proposal-heading">
        <Button variant="outline" aria-label="Về Tổng quan" leftIcon={<ArrowLeft size={18}/>}
          onClick={() => c.navigate('home')} />
        <div className="flex-1 min-w-0">
          <h1>{form.label}</h1>
          <div>{[common.partyA.name, common.partyA.cif].filter(Boolean).join(' · ')}</div>
        </div>
        <span role="status">{lease.busy ? 'Đang lưu…' : c.dirty ? 'Chưa lưu' : 'Đã lưu ' + new Date(row.saved).toLocaleString('vi-VN')}</span>
      </header>
      <div className="proposal-actions sticky top-14 z-10 bg-panel">
        <Button variant="outline" leftIcon={lease.view ? <Pencil size={16}/> : <Eye size={16}/>}
          onClick={() => lease.setView(!lease.view)}>{lease.view ? 'Sửa' : 'Xem'}</Button>
        {!lease.view && <Button leftIcon={<Save size={16}/>} disabled={lease.busy || !c.dirty} onClick={lease.save}>Lưu</Button>}
      </div>
      {lease.view ? (
        <DocumentPreview styles={UI} docTitle={form.label} docFilename={form.filename ?? template}
          docHtml={form.buildHtml(common, specific)} />
      ) : (
        <>
          <ProposalTabs tabs={tabs} index={part} select={index => lease.patch({part: index})}/>
          <div inert={lease.busy} role="tabpanel" className="bg-panel p-4 sm:p-6">
            {part === 0 ? (
              <CommonInfoForm common={common} patch={patchCommon} activeDocId={template} dossierId="cho_thue"/>
            ) : Fields && (
              <Fields common={common} specific={specific} patchCommon={patchCommon}
                patch={(change: Lease['specific']) => lease.patch({specific: change})}/>
            )}
          </div>
        </>
      )}
    </div>
  );
}
