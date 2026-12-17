import { lazy, Suspense } from 'react';
import { UI } from '../../lib/uiClasses';
import { useDocumentDossierController } from '../../hooks/useDocumentDossierController';
import { DossierWorkspace } from '../documents/dossier/DossierWorkspace';

const DocsWorkspace=lazy(()=>import('../documents/workspace/DocsWorkspace'));

export function DocumentTemplateView() {
  const ctrl = useDocumentDossierController();
  if (import.meta.env.MODE==='docs') return <Suspense fallback={<p role="status">Đang tải…</p>}><DocsWorkspace ctrl={ctrl}/></Suspense>;
  return (
    <div data-workspace-page data-workspace-panel className="bg-panel text-xs font-app">
      <DossierWorkspace styles={UI} ctrl={ctrl} />
    </div>
  );
}
