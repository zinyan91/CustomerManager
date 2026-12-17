import type {FormValues} from '../../types/appraisal';
import type {Content,TableCell} from 'pdfmake/interfaces';
import {layout,mark,shade} from './bm11PdfPeople';

const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
export const nodes=(e:Element|Document,name:string)=>Array.from(e.getElementsByTagNameNS(ns,name));
const attr=(e:Element|undefined,key='val')=>e?.getAttributeNS(ns,key);
const val=(e:Element,name:string)=>attr(nodes(e,name)[0]);
export const children=(e:Element,name:string)=>Array.from(e.children).filter(n=>n.localName===name);
export const textOf=(e:Element)=>nodes(e,'t').map(t=>t.textContent).join('').normalize('NFC');

export function paragraphReader(doc:Document,values:FormValues){
  const paragraphs=nodes(doc,'p');
  const offset=paragraphs.length-1005;
  const numbers=new Map(paragraphs.map((p,i)=>[p,i>=275+offset?i-offset:i]));
  const ordinals=new Map<Element,string>();
  const counts=new Map<string,number>();
  for(const p of paragraphs){
    const id=val(p,'numId');
    if(!id)continue;
    const n=(counts.get(id)??0)+1;
    counts.set(id,n);
    const prefix=id==='16'?['I','II','III','IV','V','VI','VII','VIII','IX'][n-1]+'.    ':
      id==='17'?n+'.  ':id==='24'?String(n):'–  ';
    ordinals.set(p,prefix);
  }
  function paragraph(p:Element):Content{
    const i=numbers.get(p)!;
    const prefix=ordinals.get(p)??'';
    const tabs=i>=237 && i<=262?nodes(p,'tab'):[];
    const leaders=tabs.filter(t=>attr(t,'leader')==='dot');
    const stops=leaders.length?tabs.filter(t=>t.parentElement?.localName==='r').slice(-leaders.length):[];
    const parts=Array.from(p.getElementsByTagName('*')).map(node=>{
      if(node.localName==='t')return node.textContent;
      if(node.localName==='tab' && node.parentElement?.localName==='r'){
        const field=stops.indexOf(node);
        if(field<0)return '    ';
        if(values[i+'.'+field]?.trim())return ' ';
        const wide=Number(attr(leaders[field],'pos'))>9000 && i!==251;
        return ' '+'.'.repeat(wide?(i===240||i===262?76:104):i===251?24:18);
      }
      if(node.localName==='br')return '\n';
      if(node.localName==='checkBox')return val(node,'checked')==='1'?'☒':'☐';
      return '';
    });
    let str=(prefix+parts.join('')).normalize('NFC').trim().replace(/ {5,}/g,'    ');
    if(i>=194 && i<=196 && str.endsWith(':'))str+=' '+'.'.repeat(128);
    if(i===257)str=str.replace(/\.\s+đồng/, ' đồng');
    if(i>=203 && i<=262)str=str.replace(/:\s+đồng/g,': ................ đồng').replace(/(\d)\s+đồng/g,'$1 đồng');
    const text=str.split(/([☐☒])/).map(t=>t==='☐'||t==='☒'?mark(t==='☒'):t);
    const jc=val(p,'jc');
    const title=val(p,'numId')==='16'||[0,2,236,289,324,362,389,390,532,533].includes(i);
    return {text:str?text:' ',bold:title||undefined,italics:i===1||i===290||undefined,
      alignment:jc==='center'?'center':jc==='right'||i===288?'right':'left',
      ...(i===0?{fontSize:12,marginBottom:5}:i===2?{margin:[0,6,0,8]}:{})};
  }
  return {paragraph,number:(p:Element)=>numbers.get(p)!};
}

type Reader={paragraph:(p:Element)=>Content;number?:(p:Element)=>number};
const cells=(row:Element)=>Array.from(row.children).flatMap(child=>child.localName==='tc'?[child]:child.localName==='sdt'?nodes(child,'tc'):[]);
const span=(cell:Element)=>Number(val(cell,'gridSpan')??1);
const height=(row:Element)=>Number(val(row,'trHeight')??0)/20;

export function wordTable(table:Element,rows:Element[],reader:Reader,headers=0,fullWidth=509):Content{
  const grid=nodes(children(table,'tblGrid')[0],'gridCol').map(c=>Number(attr(c,'w')));
  const count=grid.length;
  const total=grid.reduce((a,b)=>a+b,0);
  const padding=count===14?1.75:count>=9?2:4;
  const widths=grid.map(w=>(fullWidth-.5)*w/total-padding*2-.5);
  const active=new Map<number,{rowSpan:number}>();
  const body=rows.map((row,r)=>{
    const line:TableCell[]=[];
    for(const cell of cells(row)){
      const size=span(cell);
      const col=line.length;
      const merge=nodes(cell,'vMerge')[0];
      const first=nodes(cell,'p')[0];
      const isHeading=reader.number && (val(first,'numId')==='16'||reader.number(first)===324);
      const content:Content[]=[];
      for(const child of Array.from(cell.children)){
        if(child.localName==='p')content.push(reader.paragraph(child));
        if(child.localName==='tbl')content.push(wordTable(child,children(child,'tr'),reader,1,fullWidth-10));
      }
      const data={stack:content,colSpan:size,rowSpan:1,verticalAlignment:'middle' as const,
        bold:r<headers||isHeading||undefined,fillColor:isHeading||nodes(cell,'shd').some(s=>['EEECE1','D9D9D9','E7E6E6'].includes(attr(s,'fill')??''))?shade:undefined};
      if(merge && attr(merge)!=='restart' && active.has(col)){
        active.get(col)!.rowSpan++;
        line.push({});
      }else{
        line.push(data);
        if(merge && (r<headers||!reader.number))active.set(col,data);
        else active.delete(col);
      }
      for(let i=1;i<size;i++)line.push({});
    }
    if(line.length!==count)throw Error('Số cột không khớp bảng Word ở dòng '+(r+1));
    return line;
  });
  const plain=!reader.number && (rows.length===1 && textOf(rows[0]).includes('Đơn vị trình') || nodes(table,'tblBorders').some(b=>Array.from(b.children).every(edge=>['nil','none'].includes(attr(edge)??''))));
  return {layout:{...layout,...(plain?{hLineWidth:()=>0,vLineWidth:()=>0}:{}),paddingLeft:()=>padding,paddingRight:()=>padding},
    table:{widths,body,headerRows:headers,keepWithHeaderRows:headers?1:0,
      dontBreakRows:!rows.some(r=>nodes(r,'p').length>20||textOf(r).length>950||nodes(r,'tbl').length>0),
      heights:(i:number)=>Math.max(0,height(rows[i])-6)}};
}


