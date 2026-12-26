import type {TDocumentDefinitions} from 'pdfmake/interfaces';
import type {DocsSpacing} from './docsSpacing';

export function spacePdfParagraphs(definition:TDocumentDefinitions,settings:DocsSpacing) {
  const {line,before,after}=settings;
  if(line===undefined && before===undefined && after===undefined)return definition;
  const seen=new WeakSet<object>();
  function visit(value:unknown){
    if(!value || typeof value!=='object' || seen.has(value))return;
    seen.add(value);
    if(Array.isArray(value)){value.forEach(visit);return;}
    const item=value as Record<string,unknown>;
    if('text' in item){
      if(typeof item.text==='string' && !item.text.trim())return;
      if(line!==undefined)item.lineHeight=line;
      if(before!==undefined || after!==undefined){
        const margin=item.margin;
        const [left,top,right,bottom]=Array.isArray(margin)
          ? margin.length===2 ? [...margin,...margin] : margin
          : Array(4).fill(margin??0);
        item.margin=[left,before??item.marginTop??top,right,after??item.marginBottom??bottom];
        delete item.marginTop;
        delete item.marginBottom;
      }
      return;
    }
    visit(item.stack);
    visit(item.columns);
    if(item.table)visit((item.table as {body:unknown}).body);
  }
  visit(definition.content);
  return definition;
}
