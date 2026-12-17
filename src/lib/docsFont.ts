import {robotoCss} from './docsRoboto';

export const docsFonts = { unicode:'Arial Unicode MS', arial:'Arial', times:'Times New Roman', roboto:'Roboto', original:'Theo mẫu gốc' } as const;
export type DocsFont = keyof typeof docsFonts;

export function resolveDocsFont(mode:string, value:string|null):DocsFont {
  if (mode !== 'docs') return 'original';
  return value && Object.hasOwn(docsFonts,value) ? value as DocsFont : 'unicode';
}

export const fontStack = (key:DocsFont) => key==='original' ? '' : '"'+docsFonts[key]+'", '+(key==='times'?'serif':'Arial, sans-serif');

export function wordFontXml(xml:string,key:DocsFont) {
  if (key==='original') return xml;
  const name=docsFonts[key];
  return xml.replace(/<w:rFonts\b[^>]*\/>/g,tag=>/Symbol|Wingdings|Webdings|MS Gothic|Cambria Math/i.test(tag) ? tag :
    '<w:rFonts w:ascii="'+name+'" w:hAnsi="'+name+'" w:eastAsia="'+name+'" w:cs="'+name+'"/>');
}

export function docsFontStyle(key:DocsFont, root:string) {
  return key==='original' ? '' : (key==='roboto'?robotoCss:'')+root+', '+root+' *:not(.checked-box):not(svg *) {font-family:'+fontStack(key)+' !important;}';
}
