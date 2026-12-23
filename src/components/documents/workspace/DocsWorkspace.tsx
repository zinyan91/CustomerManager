import {SyncedDossierEditor} from './SyncedDossierEditor';
import {DrawEditor} from '../disbursement/DrawEditor';
import {NewDraw} from '../disbursement/NewDraw';
import { useAuth } from '../../../context/AuthContext';
import { useDocsWorkspace } from '../../../hooks/useDocsWorkspace';
import type { useDocumentDossierController } from '../../../hooks/useDocumentDossierController';
import { DossierWorkspace } from '../dossier/DossierWorkspace';
import { UI } from '../../../lib/uiClasses';
import Appraisal from '../appraisal/Appraisal';
import { NewProposal } from './NewProposal';
import { DocsSidebar } from './DocsSidebar';
import { ProposalEditor } from './ProposalEditor';
import { Overview } from './Overview';

export type Controller=ReturnType<typeof useDocumentDossierController>;

export default function DocsWorkspace({ctrl}:{ctrl:Controller}) {
  const {user}=useAuth();
  if(!user) return null;
  return <Workspace key={user.id} owner={user.id} ctrl={ctrl}/>;
}

function Workspace({ctrl,owner}:{ctrl:Controller;owner:string}) {
  const c=useDocsWorkspace(owner);
  const {legacy:l}=c;
  return <div className="lg:flex min-h-[calc(100dvh-56px)] bg-surface text-ink text-sm">
    <DocsSidebar c={c} ctrl={ctrl}/>
    <div className="min-w-0 flex-1">
      {(c.error || l.customerError) && <p role="alert" className="p-4 text-neg">{c.error || l.customerError}</p>}
      {(c.screen==='home'||c.screen==='lease') && c.lease.error && <p role="alert" className="p-4 text-neg">{c.lease.error}</p>}
      {(c.screen==='home'||c.screen==='repair') && c.repair.error && <p role="alert" className="p-4 text-neg">{c.repair.error}</p>}
      {c.screen==='repair' && c.repair.draft && <SyncedDossierEditor key={c.repair.draft.id} c={c} row={c.repair.draft}/>}
      {c.screen==='lease' && c.lease.draft && <SyncedDossierEditor key={c.lease.draft.id} c={c} row={c.lease.draft}/>}
      {c.screen==='drawNew'&&<NewDraw c={c}/>}
      {c.screen==='draw'&&c.gn.draft&&<DrawEditor key={c.gn.draft.id} c={c}/>}
      {c.current && <ProposalEditor key={c.current.id} c={c} row={c.current}/>}
      {c.screen==='home' && <Overview c={c}/>}
      {c.screen==='new' && <NewProposal key={c.selected} c={c}/>}
      {c.screen==='legacy' && <Appraisal c={l}/>}
      {c.screen==='dossier' && <DossierWorkspace embedded ctrl={ctrl} styles={UI}/>}
    </div>
  </div>;
}
