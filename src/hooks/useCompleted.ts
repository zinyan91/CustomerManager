import {useEffect,useRef,useState} from 'react';
import {listCompleted,readCompleted,saveCompleted,type CompletedDocument} from '../lib/completedDocuments';
import {downloadBytes} from '../lib/download';
import {errorText} from './useDisbursement';

type Source = { key:string; label:string; name:string; cif?:string; pdf:()=>Promise<Uint8Array> };

export function useCompleted(owner:string,screen:string,navigate:(page:'completed')=>boolean){
  const [rows,setRows]=useState<CompletedDocument[]>([]);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [attempt,retry]=useState(0);
  const lock=useRef(false);
  useEffect(()=>{
    if(screen!=='home' && screen!=='completed')return;
    let cancelled=false;
    setLoading(true);
    setError('');
    listCompleted(owner).then(data=>{if(!cancelled)setRows(data);})
      .catch(e=>{if(!cancelled)setError(errorText(e));})
      .finally(()=>{if(!cancelled)setLoading(false);});
    return ()=>{cancelled=true;};
  },[owner,screen,attempt]);

  async function run(key:string,action:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;
    setBusy(key);
    setError('');
    try {await action();}
    catch(e){setError(errorText(e));}
    finally{lock.current=false;setBusy('');}
  }

  return {rows,busy,error,loading,retry:()=>retry(n=>n+1),
    finish:(row:Source)=>run(row.key,async()=>{
      const saved=await saveCompleted({source_key:row.key,label:row.label,customer:row.name,cif:row.cif??''},await row.pdf());
      setRows(old=>[saved,...old]);
      navigate('completed');
    }),
    download:(row:CompletedDocument)=>run(row.source_key,async()=>{
      const bytes=await readCompleted(owner,row.source_key);
      downloadBytes(bytes,(row.label+' - '+row.customer).replace(/[\\/:*?"<>|]/g,'-')+'.pdf','application/pdf');
    })
  };
}
