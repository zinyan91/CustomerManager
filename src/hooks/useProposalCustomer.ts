import {useRef,useState} from 'react';
import {useAuth} from '../context/AuthContext';
import {saveCustomerAPI} from '../lib/api/customerApi';
import {initialStatus,proposalCustomer} from '../lib/appraisal/proposalCustomer';
import type {Proposal} from '../lib/appraisal/proposal';
import type {DocsState} from './useDocsWorkspace';

export function useProposalCustomer(c:DocsState,row:Proposal){
  const {can}=useAuth();
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [cif,setCif]=useState('');
  const [status,setStatus]=useState('');
  const [partnerCif,setPartnerCif]=useState('');
  const lock=useRef(false);
  const allowed=can('customer.edit') && row.customerId===null;
  const linked=c.legacy.customers.find(person=>String(person.Id)===row.values.partnerId);
  function show(){
    setStatus(initialStatus(row));
    setPartnerCif(linked?.CifKh??'');
    setError('');
    setOpen(true);
  }
  async function save(){
    if(!allowed || lock.current)return;
    lock.current=true;
    setBusy(true);setError('');
    try{
      const payload=proposalCustomer(row,cif,status,linked?.CifKh??partnerCif);
      const saved=await saveCustomerAPI(payload);
      c.linkCustomer(row,saved);
      setOpen(false);
    }catch(e){
      setError(e && typeof e==='object' && 'message' in e?String(e.message):String(e));
    }finally{lock.current=false;setBusy(false);}
  }
  return {allowed,open,show,close:()=>{if(!busy)setOpen(false);},busy,error,cif,setCif,status,setStatus,
    partnerCif,setPartnerCif,linked,save};
}
