import type {FormValues} from '../../types/appraisal';
import {cicCount,cicKey} from './bm06CicRows';

export function layoutCic(xml:string,values:FormValues,start:number){
  const count=cicCount(values,start);
  if(count===2)return xml;
  const offset=[...xml.matchAll(/<w:p(?=[ />])/g)][start+7]?.index;
  if(offset===undefined)throw Error('Không tìm thấy bảng CIC BM06.');
  const from=xml.lastIndexOf('<w:tr ',offset);
  const to=xml.indexOf('</w:tr>',offset)+7;
  const row=xml.slice(from,to);
  if(from<0 || row.match(/<w:tc>/g)?.length!==7)throw Error('Sai cấu trúc dòng CIC BM06.');
  if(count===1)return xml.slice(0,from)+xml.slice(to);
  const template=row.replace(/ w14:(?:paraId|textId)="[^"]+"/g,'').replace(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g,'');
  const more=Array.from({length:count-2},(_,i)=>{
    let col=-1;
    return template.replace(/<\/w:p>/g,()=>{
      const value=col<0?'':values[cicKey(start,i+2,col)]??'';
      col++;
      const text=value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
      return text?'<w:r><w:t xml:space="preserve">'+text+'</w:t></w:r></w:p>':'</w:p>';
    });
  });
  return xml.slice(0,to)+more.join('')+xml.slice(to);
}
