import { UI } from '../../lib/uiClasses';
import { useDocumentDossierController } from '../../hooks/useDocumentDossierController';
import { DossierWorkspace } from '../documents/dossier/DossierWorkspace';

export function DocumentTemplateView() {
  const ctrl = useDocumentDossierController();
  return (
    <div data-workspace-page data-workspace-panel className="bg-panel text-xs font-app">
      <DossierWorkspace styles={UI} ctrl={ctrl} />
    </div>
  );
}
