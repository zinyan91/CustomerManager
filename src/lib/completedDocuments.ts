import { supabase } from './supabase';

export interface CompletedDocument {
  source_key: string;
  customer: string;
  cif: string;
  label: string;
  completed_at: string;
}

const columns = 'source_key,customer,cif,label,completed_at';

export async function listCompleted(owner: string) {
  const rows: CompletedDocument[] = [];
  for (let start=0; ; start+=100) {
    const {data,error} = await supabase.from('docs_completed').select(columns).eq('owner_id',owner)
      .order('completed_at',{ascending:false}).order('source_key').range(start,start+99);
    if (error) throw error;
    rows.push(...data);
    if (data.length<100) return rows;
  }
}

export async function saveCompleted(info: Omit<CompletedDocument,'completed_at'>, bytes: Uint8Array) {
  const {PDFDocument} = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes,{updateMetadata:false});
  if (!doc.getPageCount()) throw Error('PDF không có trang.');
  const pdf = await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
  });
  const {data,error}=await supabase.from('docs_completed').insert({...info,pdf}).select(columns).single();
  if (error) throw error;
  return data as CompletedDocument;
}

export async function readCompleted(owner:string,key:string) {
  const {data,error}=await supabase.from('docs_completed').select('pdf').eq('owner_id',owner).eq('source_key',key).single();
  if (error) throw error;
  return Uint8Array.from(atob(data.pdf),c=>c.charCodeAt(0));
}
