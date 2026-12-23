import { useState } from 'react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import type { SyncedDossier } from '../../../lib/dossierStore';
import { UI } from '../../../lib/uiClasses';
import { DocumentPreview } from '../DocumentPreview';
import { CreditCardCommonForm } from '../dossier/CreditCardCommonForm';
import { DOSSIERS } from '../registry/dossiers';
import { TEMPLATE_BY_ID } from '../registry/templates';

const forms = DOSSIERS.find(group => group.id === 'the_tin_dung')!.documents
  .map(({templateId}) => TEMPLATE_BY_ID[templateId]);

export function CardDossier({ editor, row }: { editor: DocsState['card']; row: SyncedDossier }) {
  const [selected, select] = useState(0);
  const form = forms[selected];
  const { customerId } = row.specific;
  if (!editor.view && row.part < 3) {
    return (
      <div id="proposal-part" role="tabpanel" inert={editor.busy} className="bg-panel p-4 sm:p-6">
        <CreditCardCommonForm common={row.common} part={row.part}
          linkedId={typeof customerId === 'number' ? customerId : undefined}
          onLink={id => editor.patch({specific: {customerId: id}})}
          patch={common => editor.patch({common})}/>
      </div>
    );
  }
  return (
    <div id="proposal-part" role={editor.view ? undefined : 'tabpanel'}>
      <div className="flex flex-wrap gap-2 p-4">
        {forms.map((doc,i) => (
          <button key={doc.id} aria-pressed={selected === i} onClick={() => select(i)}
            className="rounded-lg px-3 py-2 cursor-pointer hover:bg-surface aria-pressed:bg-accent-soft aria-pressed:text-accent">
            {doc.label}
          </button>
        ))}
      </div>
      <DocumentPreview key={form.id} styles={UI} docTitle={form.label} docFilename={form.filename ?? form.id}
        docHtml={form.buildHtml(row.common, form.specificDefaults)}/>
    </div>
  );
}
