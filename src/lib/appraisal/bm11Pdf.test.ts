// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {exportBM11} from './bm11Pdf';
import {editableMap} from './proposalParts';
import type {FormValues} from '../../types/appraisal';

vi.mock('./readTemplate',()=>({readTemplate:async()=>new Uint8Array(readFileSync('apps/standalone/appraisal/BM11.docx'))}));
afterEach(()=>vi.unstubAllGlobals());

it('trích xuất được dữ liệu của tất cả trường BM11 từ PDF',async()=>{
  const fontBytes=readFileSync('node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
  vi.stubGlobal('queryLocalFonts',async ({postscriptNames}:{postscriptNames:string[]})=>
    postscriptNames.map(postscriptName=>({postscriptName,blob:async()=>({arrayBuffer:async()=>fontBytes})})));
  const map=editableMap(JSON.parse(readFileSync('apps/standalone/appraisal/BM11.json','utf8')));
  const values:FormValues={partner:'yes'};
  map.fields.forEach((f,i)=>{values[f.id]=f.check?'X':'QQ'+(1000+i)+'Z';});
  values['8.0']='NGUYỄN VĂN AN';
  values['64.0']='50,000,000';
  const data=await exportBM11(map,values);
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task=getDocument({data,useSystemFonts:false});
  try{
    const pdf=await task.promise;
    const pages=[];
    for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i);
      const text=(await page.getTextContent()).items.map(item=>'str' in item?item.str:'').join('');
      expect(text).toContain('Vietbank');
      pages.push(text);
    }
    const full=pages.join('').replace(/\s/g,'');
    for(const f of map.fields)if(!f.check)expect(full,f.id).toContain(values[f.id].replace(/\s/g,''));
    expect(full.match(/☒/g)).toHaveLength(map.fields.filter(f=>f.check).length);
    expect(full).toContain('50,000,000đồng');
    expect(full.split('PhươngánsửdụngkhoảntíndụngphụcvụhoạtđộngKinhdoanh')).toHaveLength(2);
  }finally{await task.destroy();}
},20000);



it('nhúng Roboto vào BM11 mà không yêu cầu đọc phông trên máy',async()=>{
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
    const map=editableMap(JSON.parse(readFileSync('apps/standalone/appraisal/BM11.json','utf8')));
    const data=await exportBM11(map,{'8.0':'NGUYỄN VĂN AN','64.0':'50,000,000','14.0':'X','251.0':'0','252.0':'50,000,000'});
    const pdf=Buffer.from(data).toString('latin1');
    for(const face of ['Regular','Bold','Italic','BoldItalic'])expect(pdf.includes('Roboto-'+face),face).toBe(true);
    expect(query).not.toHaveBeenCalled();
    const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task=getDocument({data,useSystemFonts:false});
    try{
      const doc=await task.promise;
      const pages=[];
      for(let i=1;i<=doc.numPages;i++){
        const page=await (await doc.getPage(i)).getTextContent();
        pages.push(page.items.map(x=>'str' in x?x.str:'').join(''));
      }
      const full=pages.join('').replace(/\s/g,'');
      expect(full).toMatch(/Tênhộkinhdoanh\/tổchức:\.{10,}/);
      expect(full).toMatch(/KinhnghiệmSXKD:\.{5,}năm/);
      expect(full).toMatch(/Tổngnguồnvốnkinhdoanh:0Vốntựcó:\.{5,}/);
      expect(full).toContain('Tiềnmặtbìnhquân:50,000,000đồng');
      expect(full).toMatch(/Cáckhoảnphảithubìnhquân:\.{5,}đồng/);
      const items=await (await doc.getPage(1)).getTextContent();
      expect(items.items.map(x=>'str' in x?x.str:'').join('')).toContain('NGUYỄN VĂN AN');
    }finally{await task.destroy();}
  }finally{

    vi.unstubAllEnvs();
  }
},20000);


