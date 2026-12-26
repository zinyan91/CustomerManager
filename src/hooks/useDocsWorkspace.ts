import {useCompleted} from './useCompleted';
import {useSyncedDossier} from './useSyncedDossier';
import {createReport} from '../lib/appraisal/reportDraft';
import {isReport} from '../lib/appraisal/reportParts';
import {useDisbursement} from './useDisbursement';
import type {Customer} from '../types';
import { useEffect,useMemo,useState } from 'react';
import { useAppraisal } from './useAppraisal';
import { manualProposal,newProposal,updateProposal,type Proposal } from '../lib/appraisal/proposal';
import { proposalStore } from '../lib/appraisal/proposalStore';

type Screen='home'|'new'|'edit'|'view'|'legacy'|'dossier'|'draw'|'completed'|'lease'|'repair'|'card'|'vhtt';

export function useDocsWorkspace(owner:string) {
  const store=useMemo(()=>proposalStore(owner),[owner]);
  const [selected,setSelected]=useState('BM11');
  const [screen,setScreen]=useState<Screen>('home');
  const legacy=useAppraisal(screen==='legacy');
  const [rows,setRows]=useState<Proposal[]>([]);
  const [current,setCurrent]=useState<Proposal>();
  const [error,setError]=useState('');
  const [linkedId,setLinkedId]=useState('');
  const [dirty,setDirty]=useState(false);


  const [group,setGroup]=useState<string | null>(null);
  const [ai,setAi]=useState(false);
  const [preview,setPreview]=useState(false);
  const customer=legacy.customers.find(c=>c.Id===current?.customerId);
  useEffect(()=>{
    function refresh(){
      try { setRows(store.list());setError(''); } catch(e){setError(String(e));}
    }
    refresh();
    window.addEventListener('storage',refresh);
    return ()=>window.removeEventListener('storage',refresh);
  },[store,screen]);
  useEffect(()=>{
    if (!dirty) return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true;}
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  const completed=useCompleted(owner,screen,navigate);
  const vhtt=useSyncedDossier('vhtt',owner,screen==='home',navigate,setDirty);
  const card=useSyncedDossier('card',owner,screen==='home',navigate,setDirty);
  const repair=useSyncedDossier('repair',owner,screen==='home',navigate,setDirty);
  const lease=useSyncedDossier('lease',owner,screen==='home',navigate,setDirty);
  const gn=useDisbursement(owner,screen==='home',navigate,setDirty);
  function navigate(next:Screen,row?:Proposal):boolean{
    if(vhtt.busy || gn.busy || lease.busy || repair.busy || card.busy)return false;
    if (dirty && !window.confirm('Rời biểu mẫu và bỏ thay đổi chưa lưu?')) return false;
    window.scrollTo(0,0);setLinkedId('');setGroup(null);setAi(false);setDirty(false);setError('');setCurrent(row);setPreview(next==='view');setScreen(next);
    return true;
  }
  function persist(row:Proposal,remove=false) {
    if (remove && !window.confirm('Xóa bản nháp '+(row.form??'BM11')+' của '+row.name+'?')) return;
    try {
      const saved=store.write(row,remove);
      setRows(store.list());
      if (saved) {setCurrent(saved);setDirty(false);}
      setError('');
    } catch(e){setError(String(e));}
  }
  const allowed=new Map(legacy.customers.map(person=>[person.Id,person.CifKh]));
  const allowedCifs = new Set(allowed.values());
  const visibleLeases = lease.rows.filter(({common}) => !common.partyA.cif || allowedCifs.has(common.partyA.cif));
  const visibleRepairs = repair.rows.filter(({common}) => !common.partyA.cif || allowedCifs.has(common.partyA.cif));
  const visibleCards = card.rows.filter(({specific}) =>
    specific.customerId == null || (typeof specific.customerId === 'number' && allowed.has(specific.customerId)));
  const visibleVhtt = vhtt.rows.filter(row => {
    const {cif} = vhtt.party(row);
    return !cif || allowedCifs.has(cif);
  });
  return {completed,vhtt: {...vhtt, rows: visibleVhtt},card: {...card, rows: visibleCards},repair: {...repair, rows: visibleRepairs},lease: {...lease, rows: visibleLeases},gn,selected:current?.form??(current?'BM11':selected),legacy,screen,current,customer,dirty,ai,setAi,group,setGroup,preview,setPreview,navigate,error,
    rows:rows.filter(row=>row.customerId===null || allowed.get(row.customerId)===row.cif),
    startManual:(name:string,spouse?:string|number)=>{
      if(navigate('edit',isReport(selected)?createReport(selected,crypto.randomUUID(),legacy.customers,undefined,name,spouse):manualProposal(crypto.randomUUID(),name,spouse,legacy.customers)))setDirty(true);
    },
    start:(id:number|null)=>{
      const person=legacy.customers.find(c=>c.Id===id);
      if(person && navigate('edit',isReport(selected)?createReport(selected,crypto.randomUUID(),legacy.customers,person):newProposal(crypto.randomUUID(),person,legacy.customers))) setDirty(true);
    },
    linkedId,
    linkCustomer:(row:Proposal,person:Customer)=>{
      const next={...row,customerId:person.Id,cif:person.CifKh,name:person.FullName};
      legacy.includeCustomer(person);
      setCurrent(next);
      setLinkedId(row.id);
      setDirty(true);
      persist(next);
    },
    save:()=>{if(current)persist(current);},remove:(row:Proposal)=>persist(row,true),
    change:(key:string,value:string)=>{
      if((!customer && current?.customerId!==null) || screen!=='edit')return;
      setCurrent(old=>old && updateProposal(old,key,value,customer,legacy.customers));setDirty(true);
    },
    selectPart:(part:number)=>{setCurrent(old=>old && {...old,part});setDirty(true);},
    openForm:(id:string)=>{
      if(id==='BM11'||isReport(id)) { if(navigate('new'))setSelected(id);return; }
      if(navigate('legacy')) legacy.select(id);
    }
  };
}
export type DocsState=ReturnType<typeof useDocsWorkspace>;
