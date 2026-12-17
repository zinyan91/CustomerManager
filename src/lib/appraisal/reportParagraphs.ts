import type {Content} from 'pdfmake/interfaces';
import type {FormValues} from '../../types/appraisal';
import {nodes,textOf} from './bm11PdfWordTable';
import {mark} from './bm11PdfPeople';

const val=(el:Element|undefined,key:string)=>el?.getAttribute('w:'+key)??'';
const prop=(el:Element,key:string)=>val(nodes(el,key)[0],'val');
function numbering(doc:Document,definitions:Document){
  const styles=new Map(nodes(definitions,'abstractNum').map(n=>[val(n,'abstractNumId'),nodes(n,'lvl')]));
  const lists=new Map(nodes(definitions,'num').map(n=>[val(n,'numId'),styles.get(prop(n,'abstractNumId'))]));
  const counts=new Map<string,number[]>();
  const prefixes=new Map<Element,string>();
  for(const p of nodes(doc,'p')){
    const id=prop(p,'numId');
    const level=Number(prop(p,'ilvl'));
    const style=lists.get(id)?.[level];
    if(!style)continue;
    const numbers=counts.get(id)??[];
    numbers.length=level+1;
    numbers[level]=(numbers[level]??0)+1;
    counts.set(id,numbers);
    const fmt=prop(style,'numFmt');
    const prefix=prop(style,'lvlText').replace(/%(\d)/g,(_,n)=>{
      const i=numbers[Number(n)-1]??1;
      if(fmt==='upperRoman')return ['I','II','III','IV','V','VI','VII','VIII','IX','X'][i-1]??String(i);
      if(fmt==='lowerLetter')return String.fromCharCode(96+i);
      return String(i);
    });
    prefixes.set(p,fmt==='bullet'?'–  ':prefix+'  ');
  }
  return prefixes;
}

export function reportParagraphs(doc:Document,definitions:Document,values:FormValues){
  const prefixes=numbering(doc,definitions);
  const filled=new Set(Object.keys(values).filter(k=>values[k]?.trim()).map(k=>parseInt(k)));
  const indices=new Map(nodes(doc,'p').map((p,i)=>[p,i]));
  function paragraph(p:Element):Content{
    const heading=nodes(p,'txbxContent')[0];
    const raw=heading?textOf(heading):textOf(p);
    const title=raw.trim().startsWith('TỜ TRÌNH');
    const jc=prop(p,'jc');
    const text:Content[]=[prefixes.get(p)??''];
    const dotted=nodes(p,'tab').some(t=>val(t,'leader')==='dot') && !filled.has(indices.get(p)!);
    for(const run of nodes(heading??p,'r')){
      const bold=nodes(run,'b').some(b=>!['false','0'].includes(val(b,'val')));
      const italics=nodes(run,'i').some(b=>!['false','0'].includes(val(b,'val')));
      for(const child of Array.from(run.children)){
        if(child.localName==='br')text.push('\n');
        if(child.localName==='tab')text.push(dotted?' .................. ':'   ');
        if(child.localName!=='t')continue;
        for(const t of (child.textContent??'').normalize('NFC').split(/([☐☒]|\u20de)/)){
          if(t)text.push(/[☐☒]|\u20de/.test(t)?mark(t==='☒'):{text:t,bold:bold||undefined,italics:italics||undefined});
        }
      }
    }
    return {text,alignment:title||jc==='center'?'center':jc==='right'?'right':'left',
      bold:title||!!heading||undefined,fontSize:title?12:heading?11:10,margin:heading||title?[0,6,0,4]:[0,0,0,1]};
  }
  return {paragraph};
}
