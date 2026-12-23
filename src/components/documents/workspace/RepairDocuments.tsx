import { useState } from 'react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import type { SyncedDossier } from '../../../lib/dossierStore';
import { UI } from '../../../lib/uiClasses';
import { DocumentPreview } from '../DocumentPreview';
import { TEMPLATE_BY_ID } from '../registry/templates';

const documents = [
  {id: 12, title: 'Hợp đồng', template: 'construction'},
  {id: 7, title: 'Đề nghị thanh toán', template: 'payment_request_const'},
  {id: 14, title: 'Giấy cam kết', template: 'cam_ket'},
];

export function RepairDocuments({c, row}: {c: DocsState; row: SyncedDossier}) {
  const [index, select] = useState(0);
  const commitment = row.specific.commitment !== false;
  const tabs = commitment ? documents : documents.slice(0, 2);
  const form = TEMPLATE_BY_ID[tabs[index].template];
  return (
    <div role={c.repair.view ? undefined : "tabpanel"}>
      {!c.repair.view && (
        <label className="flex items-center gap-2 p-4">
          <input type="checkbox" checked={commitment} disabled={c.repair.busy}
            onChange={event => {
              if (index === 2) select(0);
              c.repair.patch({specific: {commitment: event.target.checked}});
            }}/>
          Kèm giấy cam kết
        </label>
      )}
      <div className="flex flex-wrap gap-2 p-4">
        {tabs.map((doc,i) => <button key={doc.id} aria-pressed={index === i} onClick={() => select(i)}
          className="rounded-lg px-3 py-2 cursor-pointer hover:bg-surface aria-pressed:bg-accent-soft aria-pressed:text-accent">{doc.title}</button>)}
      </div>
      <DocumentPreview key={form.id} styles={UI} docTitle={form.label} docFilename={form.filename ?? form.id}
        docHtml={form.buildHtml(row.common, row.specific)}/>
    </div>
  );
}
