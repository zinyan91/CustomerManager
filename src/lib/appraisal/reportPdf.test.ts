// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {exportPdf} from './exportForm';
import {soloFields} from './partner';
import type {FormValues} from '../../types/appraisal';

vi.mock('./readTemplate',()=>({readTemplate:async(id:string)=>new Uint8Array(readFileSync('apps/standalone/appraisal/'+id+'.docx'))}));
afterEach(()=>vi.unstubAllGlobals());

it.each(['BM06','BM07','BM08','BM09'].flatMap(id=>id==='BM08'?[{id,solo:true}]:[{id,solo:true},{id,solo:false}]))('$id xuất văn bản theo hồ sơ solo=$solo',async ({id,solo})=>{
  vi.stubEnv('MODE','docs');
  vi.stubGlobal('localStorage',{getItem:()=> 'roboto'});

  const query=vi.fn();
  vi.stubGlobal('queryLocalFonts',query);
  vi.stubGlobal('fetch',async (url:string)=>{
    const file=url.split('/').pop()!.split('?')[0];
    const path=file.startsWith('Roboto_')?'@expo-google-fonts/roboto/'+file.slice(7,-4)+'/':'dejavu-fonts-ttf/ttf/';
    const bytes=readFileSync('node_modules/'+path+file);
    return {ok:true,arrayBuffer:async()=>bytes};
  });
  try{
    const map=JSON.parse(readFileSync('apps/standalone/appraisal/'+id+'.json','utf8'));
    if(solo)map.fields=soloFields(id,map.fields);
    const values:FormValues={};
    map.fields.forEach((f:{id:string;check:boolean},i:number)=>{values[f.id]=f.check?'X':'ZZ'+(1000+i)+'Q';});
    if(id==='BM06'){
      Object.assign(values,{'89.0':'TOITEST','139.1':'NOTEA','140.1':'NOTEB','141.1':'NOTEC'});
      if(!solo)Object.assign(values,{'181.1':'NOTED','182.1':'NOTEE','183.1':'NOTEF'});
    }
    const output={...values};
    if(!solo)output.partner='yes';
    if(id==='BM06'){
      output['114.rows']='3';
      output['114.row2.0']='EXTRABANK';
      if(!solo){
        output['156.rows']='3';
        output['156.row2.0']='SPOUSEBANK';
      }
    }
    const data=await exportPdf(new Uint8Array(),map,output);
    const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task=getDocument({data,useSystemFonts:false});
    try{
      const pdf=await task.promise;
      const pages=[];
      for(let i=1;i<=pdf.numPages;i++){
        const items=await (await pdf.getPage(i)).getTextContent();
        pages.push(items.items.map(x=>'str' in x?x.str:'').join('').replace(/\s/g,''));
      }
      const full=pages.join('');
      const missing=Object.entries(values).filter(([,v])=>v!=='X'&&!full.includes(v)).map(([k])=>k);
      expect(missing).toEqual([]);
      if(id==='BM06'){
        expect(full).toContain('EXTRABANK');
        if(!solo)expect(full).toContain('SPOUSEBANK');
      }
      expect(pages[0]).toContain('CBQHKH');
      expect(pages.at(-1)).toContain('CBTĐ');
    }finally{await task.destroy();}
  }finally{vi.unstubAllEnvs();}
},30000);
