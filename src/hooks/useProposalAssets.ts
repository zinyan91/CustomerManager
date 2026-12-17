import {useState,useEffect} from 'react';
import {fetchProposalAssets} from '../lib/api/collateralApi';
import {upgradeAssets} from '../lib/appraisal/bm11Assets';
import type {Collateral,Customer} from '../types';

export function useProposalAssets(customer:Customer|undefined,assets:string|undefined,change:(id:string,value:string)=>void){
  const customerId=customer?.Id;
  const [items,setItems]=useState<Collateral[]>([]);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(customerId==null)return;
    let active=true;
    setLoading(true);setError('');
    fetchProposalAssets(customerId).then(data=>{
      if(active)setItems(data);
    }).catch(e=>{if(active)setError(e.message??String(e));})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[customerId,attempt]);
  useEffect(()=>{
    if(!customer || !assets || !items.length)return;
    const updated=upgradeAssets(assets,items,customer);
    if(updated!==assets)change('assets',updated);
  },[customer,assets,items,change]);
  return {items:items.filter(i=>i.CustomerId===customerId),loading,error,retry:()=>setAttempt(n=>n+1)};
}
