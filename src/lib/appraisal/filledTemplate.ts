import type {FormValues,TemplateMap} from '../../types/appraisal';
import {readTemplate} from './readTemplate';
import {relationshipFields} from './bm06Relationship';
import {fillAssetWord} from './bm11AssetOutput';

export async function filledTemplate(map:TemplateMap,values:FormValues){
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await readTemplate(map.id, 'docx'));
  const path = 'word/document.xml';
  const body = await zip.file(path)!.async('arraybuffer');
  const hash = await crypto.subtle.digest('SHA-256', body);
  const digest = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  if (digest !== map.digest) throw Error('Tệp Word đã thay đổi. Vui lòng tải lại biểu mẫu.');
  if(map.id==='BM06')map={...map,fields:relationshipFields(map.fields)};
  const xml = fillAssetWord(new TextDecoder().decode(body), map, values);
  return {zip,xml,path};
}
