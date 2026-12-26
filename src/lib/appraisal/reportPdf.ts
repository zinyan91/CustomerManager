import {spacePdfParagraphs} from '../docsPdfSpacing';
import {readSpacing} from '../docsSpacingStore';
import type {Content,TDocumentDefinitions} from 'pdfmake/interfaces';
import type {FormValues,TemplateMap} from '../../types/appraisal';
import {readDocsFont} from '../docsFontStore';
import {filledTemplate} from './filledTemplate';
import {layoutWord} from './soloWord';
import {pdfEngine} from './bm11PdfFonts';
import {children,nodes,textOf,wordTable} from './bm11PdfWordTable';
import {reportParagraphs} from './reportParagraphs';

const parse=(xml:string)=>new DOMParser().parseFromString(xml,'application/xml');
function footerLines(xml:string){
  const lines=nodes(parse(xml),'p').map(textOf).filter(t=>t.trim());
  const [staff,sign]=lines[0].split('CKS:');
  const body=lines.slice(1).join(' ');
  return {staff,sign,notice:body.split('Trang')[0].trim(),code:body.slice(body.indexOf('BM0'))};
}

export async function exportReport(map:TemplateMap,values:FormValues){
  const [{zip,xml},{engine,family}]=await Promise.all([filledTemplate(map,values),pdfEngine(readDocsFont())]);
  const doc=parse(layoutWord(xml,map.id,values));
  const size=nodes(doc,'pgSz')[0];
  const width=Number(size.getAttribute('w:w'))/20;
  const height=Number(size.getAttribute('w:h'))/20;
  const body=nodes(doc,'body')[0];
  const reader=reportParagraphs(doc,parse(await zip.file('word/numbering.xml')!.async('string')),values);
  const footers=await Promise.all((map.id==='BM09'?[1,2]:[2,4]).map(async n=>footerLines(await zip.file('word/footer'+n+'.xml')!.async('string'))));
  const logo=await zip.file(map.id==='BM06'?'word/media/image2.png':'word/media/image1.png')!.async('base64');
  const content:Content[]=[];
  let next=false;
  const review:{stack:Content[];pageBreak:'before';positions?:{pageNumber:number}[]}={stack:[],pageBreak:'before'};
  for(const el of Array.from(body.children)){
    if(el.localName==='p' && nodes(el,'sectPr').length){next=true;continue;}
    let block:Content;
    if(el.localName==='tbl'){
      const rows=children(el,'tr');
      block=wordTable(el,rows,reader,0,width-92);
    }else if(el.localName==='p' && textOf(el).trim())block=reader.paragraph(el);
    else continue;
    if(next){
      review.stack.push(block);
      content.push(review);
      next=false;
    }else content.push(block);
  }
  const definition:TDocumentDefinitions={
    pageSize:{width,height},pageMargins:[50,64,42,88],defaultStyle:{font:family,fontSize:10,lineHeight:1.25},
    styles:{mark:{font:family+'Marks'}},content,info:{title:map.id},
    header:()=>({image:'data:image/png;base64,'+logo,width:114,margin:[50,19,0,0]}),
    footer:(page,total)=>{
      const f=footers[page>=(review.positions?.[0]?.pageNumber??Infinity)?1:0];
      return {margin:[50,10,42,0],fontSize:8.5,lineHeight:1.18,italics:true,stack:[
        {columns:[{text:f.staff},{text:'CKS:'+f.sign,alignment:'right'}]},
        {text:f.notice,marginTop:3},
        {columns:[{text:f.code},{text:'Trang: '+page+'/'+total,width:66,alignment:'right',italics:false}],marginTop:2}
      ]};
    }
  };
  return new Uint8Array(await engine.createPdf(spacePdfParagraphs(definition,readSpacing())).getBuffer());
}
