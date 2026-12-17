import type {FormValues,TemplateMap} from '../../types/appraisal';
import {amountField} from './bm11Layout';
import {assetRows} from './bm11Assets';
import {fillWord} from './word';

function rowBounds(xml:string){
  const p=[...xml.matchAll(/<w:p(?=[ />])/g)][269].index;
  const start=xml.lastIndexOf('<w:tr ',p);
  const end=xml.indexOf('</w:tr>',p)+7;
  if(start<0 || end<p || xml.slice(start,end).match(/<w:tc>/g)?.length!==5)
    throw Error('Không tìm thấy dòng tài sản bảo đảm BM11.');
  return {start,end};
}

export function fillAssetWord(xml:string,map:TemplateMap,values:FormValues){
  if(map.id!=='BM11')return fillWord(xml,map.fields,values);
  let index=0;
  xml=xml.replace(/<w:p(?=[ />])[^>]*>.*?<\/w:p>/gs,paragraph=>{
    const key=(index++)+'.0';
    return amountField.test(key) && values[key]?.trim()?paragraph.replace(/<w:tab\s*\/>/g,''):paragraph;
  });
  if(!values.assets)return fillWord(xml,map.fields,values);
  const rows=assetRows(values);
  const body=fillWord(xml,map.fields.filter(f=>f.section!==9),values);
  const {start,end}=rowBounds(body);
  const fields=map.fields.filter(f=>f.section===9);
  const content=rows.map(row=>{
    const filled=fillWord(xml,fields,row);
    const bounds=rowBounds(filled);
    return filled.slice(bounds.start,bounds.end);
  });
  return body.slice(0,start)+content.join('')+body.slice(end);
}
