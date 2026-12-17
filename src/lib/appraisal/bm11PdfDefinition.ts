import type {Content,TDocumentDefinitions} from 'pdfmake/interfaces';
import type {FormValues} from '../../types/appraisal';
import {bankCount} from './bm11Banks';
import {children,nodes,paragraphReader,textOf,wordTable} from './bm11PdfWordTable';
import {peopleTables} from './bm11PdfPeople';

export function bm11Definition(xml:string,footer:string,logo:string,values:FormValues,solo:boolean,family:string):TDocumentDefinitions{
  const parser=new DOMParser();
  const doc=parser.parseFromString(xml,'application/xml');
  const body=nodes(doc,'body')[0];
  if(!body)throw Error('Không đọc được nội dung Word BM11.');
  const reader=paragraphReader(doc,values);
  const content:Content[]=[];
  let tableIndex=0;
  for(const el of Array.from(body.children)){
    if(el.localName==='tbl'){
      const rows=children(el,'tr');
      if(tableIndex===0){
        const section=(from:number,to:number,headers=0)=>wordTable(el,rows.slice(from,to),reader,headers);
        content.push(section(0,1),...peopleTables(values,solo),section(33,35),
          section(35,37+bankCount(values),2),section(41,55),section(55,56),section(56,rows.length-2,2),section(rows.length-2,rows.length));
      }else{
        const headers=[0,2,0,2,2][tableIndex];
        content.push(wordTable(el,rows,reader,headers));
      }
      tableIndex++;
      continue;
    }
    if(el.localName!=='p')continue;
    const n=reader.number(el);
    if(!textOf(el).trim())continue;
    if(n===289||n===290)continue;
    if(n===288){
      const sign=nodes(doc,'p');
      const start=sign.indexOf(el);
      content.push({unbreakable:true,margin:[0,10,0,86],stack:[reader.paragraph(el),
        ...[1,2].map(i=>({columns:textOf(sign[start+i]).trim().split(/ {3,}|(?<=\)) (?=\()/).map(text=>({text,alignment:'center' as const,bold:i===1,italics:i===2})),marginTop:4}))]});
      continue;
    }
    if([318,389,532].includes(n))content.push({stack:[reader.paragraph(el)],pageBreak:'before',marginBottom:4});
    else if(n===362)content.push({stack:[reader.paragraph(el)],marginTop:12});
    else content.push(reader.paragraph(el));
  }
  const footerDoc=parser.parseFromString(footer,'application/xml');
  const foot=textOf(footerDoc.documentElement);
  const notice=foot.slice(0,foot.indexOf('Trang')).trim();
  const code=foot.slice(foot.indexOf('BM11_'));
  return {pageSize:{width:612,height:792},pageMargins:[57,72,46,85],defaultStyle:{font:family,fontSize:10,lineHeight:1.48},
    styles:{mark:{font:family+'Marks'}},info:{title:'BM11_Giay de nghi kiem phuong an KHCN'},content,
    header:()=>({image:logo,width:120,margin:[57,29,0,0]}),
    footer:(page,count)=>({margin:[57,15,46,0],fontSize:9,lineHeight:1.22,stack:[
      {columns:[{text:notice,italics:true},{text:'Trang '+page+' / '+count,width:64,alignment:'right',marginTop:13}]},
      {text:code,italics:true,marginTop:3}
    ]})};
}

