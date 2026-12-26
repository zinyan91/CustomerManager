import {type DocsSpacing,wordSpacing} from './docsSpacing';

const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';

export function spaceWordParagraphs(xml:string,settings:DocsSpacing) {
  const attributes=Object.entries(wordSpacing(settings));
  if (!attributes.length) return xml;
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror')) throw Error('Không đọc được nội dung Word để giãn đoạn.');
  const make=(name:string)=>doc.createElementNS(ns,'w:'+name);
  for(const paragraph of Array.from(doc.getElementsByTagNameNS(ns,'p'))){
    if(!paragraph.getElementsByTagNameNS(ns,'t').length) continue;
    let props=paragraph.firstElementChild;
    if(props?.localName!=='pPr'){
      props=make('pPr');
      paragraph.prepend(props);
    }
    let spacing=Array.from(props.children).find(el=>el.localName==='spacing');
    if(!spacing){
      spacing=make('spacing');
      const next=Array.from(props.children).find(el=>/^(ind|contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)$/.test(el.localName));
      props.insertBefore(spacing,next??null);
    }
    for (const side of ['before','after'] as const) {
      if(settings[side]!==undefined) spacing.removeAttributeNS(ns,side+'Lines');
    }
    for(const [name,value] of attributes)spacing.setAttributeNS(ns,'w:'+name,String(value));
  }
  return new XMLSerializer().serializeToString(doc);
}
