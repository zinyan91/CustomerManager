import { wordFontXml, type DocsFont } from './docsFont';

export async function formatWordBytes(bytes:Uint8Array,key:DocsFont) {
  if (key==='original') return bytes;
  const {default:JSZip}=await import('jszip');
  const zip=await JSZip.loadAsync(bytes);
  await Promise.all(zip.file(/^word\/(?:document|styles|stylesWithEffects|header\d+|footer\d+|footnotes|endnotes|numbering)\.xml$/).map(async file=>{
    const xml=await file.async('string');
    zip.file(file.name,wordFontXml(xml,key));
  }));
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
