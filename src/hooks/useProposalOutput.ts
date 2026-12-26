import {useSpacingSnapshot} from './useSpacingSnapshot';
import {supportsPartner} from '../lib/appraisal/partner';
import {useEffect,useRef,useState} from 'react';
import {useAppraisalTemplate} from './useAppraisalTemplate';
import {applicantOutput} from '../lib/appraisal/bm11Layout';
import {editableMap} from '../lib/appraisal/proposalParts';
import {exportForm,exportPdf} from '../lib/appraisal/exportForm';
import type {Proposal} from '../lib/appraisal/proposal';

export function useProposalOutput(row:Proposal,preview:boolean) {
  const spacing=useSpacingSnapshot();
  const id=row.form??'BM11';
  const template=useAppraisalTemplate(id,supportsPartner(id) && !row.values.partner);
  const {file}=template;
  const frame=useRef<HTMLIFrameElement>(null);
  const [url,setUrl]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [printing,setPrinting]=useState(false);
  const pending=useRef(false);
  useEffect(()=>{
    let cancelled=false;
    let src='';
    setUrl('');
    if(printing && !pending.current){setPrinting(false);return;}
    if(preview || printing)setError('');
    if(file && (preview || printing)) void exportPdf(file.source,id==='BM11'?editableMap(file.map):file.map,id==='BM11'?applicantOutput(row.values):row.values).then(bytes=>{
      if(cancelled)return;
      src=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
      setUrl(src);
    }).catch(e=>{if(!cancelled){setError(String(e));pending.current=false;setPrinting(false);}});
    return ()=>{cancelled=true;if(src)URL.revokeObjectURL(src);};
  },[id,file,preview,row.values,printing,spacing]);
  function print(){
    try {frame.current?.contentWindow?.print();}
    catch(e){setError(String(e));}
  }
  async function download(type:'pdf'|'docx') {
    if(!file)return;
    setBusy(true);setError('');
    try {await exportForm(id==='BM11'?editableMap(file.map):file.map,type,id==='BM11'?applicantOutput(row.values):row.values,file.source);}
    catch(e){setError(String(e));}
    finally{setBusy(false);}
  }
  return {template,url,frame,busy,error,download,print:()=>{
      if(url) print();
      else {pending.current=true;setPrinting(true);}
    },
    loaded:()=>{if(pending.current){pending.current=false;print();}}};
}
