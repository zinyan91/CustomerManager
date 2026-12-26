import { ArrowLeft, Eye, Pencil, Save } from 'lucide-react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { CardDossier } from './CardDossier';
import type { SyncedDossier } from '../../../lib/dossierStore';
import { UI } from '../../../lib/uiClasses';
import { Button } from '../../ui/Button';
import { DocumentPreview } from '../DocumentPreview';
import { CommonInfoForm } from '../dossier/CommonInfoForm';
import { SPECIFIC_FORM_BY_ID } from '../dossier/specificForms';
import { TEMPLATE_BY_ID } from '../registry/templates';
import { RepairDocuments } from './RepairDocuments';
import { ProposalTabs } from './ProposalTabs';



export function SyncedDossierEditor({ c, row, editor }: { c: DocsState; row: SyncedDossier; editor: DocsState["card"] }) {
  const repair = editor.kind === 'repair';
  const tabs = editor.parts.map((title, index) => ({ title, id: (editor.kind === 'card' ? [1, 7, 2, 14] : [1, 12, 14])[index] }));
  const { common, specific, template, part } = row;
  const vhtt = editor.kind === 'vhtt';
  const party = editor.party(row);
  const form = TEMPLATE_BY_ID[template];
  const Fields = SPECIFIC_FORM_BY_ID[template];
  const patchCommon = (change: Partial<SyncedDossier['common']>) => editor.patch({ common: change });
  return (
    <div className="proposal-editor" data-dossier={editor.kind}>
      <header className="proposal-heading">
        <Button variant="outline" aria-label="Về Tổng quan" leftIcon={<ArrowLeft size={18}/>}
          onClick={() => c.navigate('home')} />
        <div className="flex-1 min-w-0">
          <h1>{editor.title(row)}</h1>
          <div>{[party.name, party.cif].filter(Boolean).join(' · ')}</div>
        </div>
        <span role="status">{editor.busy ? 'Đang lưu…' : c.dirty ? 'Chưa lưu' : 'Đã lưu ' + new Date(row.saved).toLocaleString('vi-VN')}</span>
      </header>
      <div className="proposal-actions sticky top-14 z-10 bg-panel">
        <Button variant="outline" leftIcon={editor.view ? <Pencil size={16}/> : <Eye size={16}/>}
          onClick={() => editor.setView(!editor.view)}>{editor.view ? 'Sửa' : 'Xem'}</Button>
        {!editor.view && <Button leftIcon={<Save size={16}/>} disabled={editor.busy || !c.dirty} onClick={editor.save}>Lưu</Button>}
      </div>
      {!editor.view && !vhtt && <ProposalTabs tabs={tabs} index={part} select={index => editor.patch({part: index})}/>}
      {editor.kind === 'card' ? <CardDossier editor={editor} row={row}/> :
        repair && (editor.view || part === 2) ? <RepairDocuments c={c} row={row}/> : editor.view ? (
        <DocumentPreview styles={UI} docTitle={form.label} docFilename={form.filename ?? template}
          docHtml={form.buildHtml(common, specific)} />
      ) : (
          <div inert={editor.busy} role="tabpanel" className="bg-panel p-4 sm:p-6">
            {!vhtt && part === 0 ? (
              <CommonInfoForm common={common} patch={patchCommon} activeDocId={repair ? 'payment_request_const' : template} dossierId={repair ? 'sua_chua_nha' : 'cho_thue'}/>
            ) : Fields && (
              <Fields common={common} specific={specific} patchCommon={patchCommon}
                patch={(change: SyncedDossier['specific']) => editor.patch({specific: change})}/>
            )}
          </div>
      )}
    </div>
  );
}
