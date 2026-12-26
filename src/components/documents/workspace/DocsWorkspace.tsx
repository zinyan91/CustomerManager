import {Completed} from './Completed';
import {SyncedDossierEditor} from './SyncedDossierEditor';
import {DrawEditor} from '../disbursement/DrawEditor';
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
      {[c.lease,c.repair,c.card,c.vhtt].map(group => c.screen===group.kind && group.draft && (
        <div key={group.draft.id}>
          {group.error && <p role="alert" className="p-4 text-neg">{group.error}</p>}
          <SyncedDossierEditor c={c} editor={group} row={group.draft}/>
        </div>
      ))}
      {c.screen==='draw'&&c.gn.draft&&<DrawEditor key={c.gn.draft.id} c={c}/>}
      {c.current && <ProposalEditor key={c.current.id} c={c} row={c.current}/>}
      {c.completed.error && <p role="alert" className="p-4 text-neg">{c.completed.error} <button className="underline" onClick={c.completed.retry}>Thử lại</button></p>}
      {c.screen==='completed' && <Completed c={c}/>}
      {c.screen==='home' && <Overview c={c}/>}
      {c.screen==='new' && <NewProposal key={c.selected} c={c}/>}
      {c.screen==='legacy' && <Appraisal c={l}/>}
      {c.screen==='dossier' && <DossierWorkspace embedded ctrl={ctrl} styles={UI}/>}
    </div>
  </div>;
}
