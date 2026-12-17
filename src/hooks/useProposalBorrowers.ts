import {useEffect,useState} from 'react';
import type {Customer} from '../types';
import {fetchCustomerClassificationAPI} from '../lib/api/customerClassificationApi';
import {fetchAssignedDepositCustomers} from '../lib/api/depositManagementApi';

interface Directory {
  source:Customer[];
  customers:Customer[];
  error?:string;
}

export function useProposalBorrowers(customers:Customer[]){
  const [directory,setDirectory]=useState<Directory>();
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let active=true;
    if(!customers.length)return;
    void Promise.all([fetchCustomerClassificationAPI(customers.map(c=>c.Id)),fetchAssignedDepositCustomers()])
      .then(([groups,assigned])=>{
        if(!active)return;
        const excluded=new Set(assigned.map(person=>person.Id));
        setDirectory({source:customers,customers:customers.filter(c=>!excluded.has(c.Id) && !groups.get(c.Id)?.HasDeposit)});
      }).catch(e=>{
        if(active)setDirectory({source:customers,customers:[],error:e instanceof Error?e.message:String(e)});
      });
    return ()=>{active=false;};
  },[customers,revision]);
  const ready=directory?.source===customers;
  return {customers:ready?directory.customers:[],error:ready?directory.error:undefined,
    loading:customers.length>0 && !ready,retry:()=>{setDirectory(undefined);setRevision(n=>n+1);}};
}
