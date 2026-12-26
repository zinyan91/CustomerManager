import pdfMake from 'pdfmake/build/pdfmake';
import symbols from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';
import {docsFonts,type DocsFont} from '../docsFont';

import {robotoFiles} from '../docsRoboto';

const names={
  unicode:['ArialUnicodeMS','ArialUnicodeMS-Bold','ArialUnicodeMSItalic','ArialUnicodeMS-Bold-Italic'],
  arial:['ArialMT','Arial-BoldMT','Arial-ItalicMT','Arial-BoldItalicMT'],
  times:['TimesNewRomanPSMT','TimesNewRomanPS-BoldMT','TimesNewRomanPS-ItalicMT','TimesNewRomanPS-BoldItalicMT']
};
type Face=keyof typeof names|'roboto';
type LocalFace={family?:string;style?:string;postscriptName:string;blob:()=>Promise<Blob>};
type FontWindow=Window & {queryLocalFonts?:(options?:{postscriptNames:string[]})=>Promise<LocalFace[]>};
const pending=new Map<Face,Promise<void>>();

async function localFiles(face:keyof typeof names){
  const family=docsFonts[face];
  const browser=window as FontWindow;
  if(!browser.queryLocalFonts)throw Error('Trình duyệt không hỗ trợ đọc phông trên máy. Hãy mở Docs bằng Chrome hoặc Edge để dùng '+family+'.');
  const requested=names[face];
  let fonts:LocalFace[];
  try {
    fonts=await browser.queryLocalFonts({postscriptNames:requested});
    if(face==='unicode' && fonts.length<4){
      const all=await browser.queryLocalFonts();
      fonts=all.filter(f=>f.family?.toLowerCase()===family.toLowerCase() || requested.includes(f.postscriptName));
    }
  } catch(error) {
    if(error instanceof DOMException && ['NotAllowedError','SecurityError'].includes(error.name))
      throw Error('Hãy cho phép Docs truy cập phông chữ trên máy trong phần cài đặt trang web của trình duyệt.');
    throw error;
  }
  if(!fonts.length) {
    const permission=await navigator.permissions?.query({name:'local-fonts' as PermissionName}).catch(()=>undefined);
    if(permission?.state==='denied') throw Error('Trình duyệt đang chặn Docs truy cập phông chữ trên máy. Hãy bật quyền này trong cài đặt trang web.');
    throw Error('Trình duyệt chưa cung cấp phông '+family+'. Kiểm tra quyền đọc phông và khởi động lại trình duyệt sau khi cài phông.');
  }
  const files:string[]=[];
  const styles=[/^(regular|normal|book|roman)$/i,/^bold$/i,/^(italic|oblique)$/i,/^bold[ -]?(italic|oblique)$/i];
  for(const [i,name] of requested.entries()){
    const font=fonts.find(f=>f.postscriptName===name) ?? fonts.find(f=>styles[i].test(f.style??''));
    if(!font && face==='unicode' && i>0){files.push(files[0]);continue;}
    if(!font)throw Error('Không tìm thấy kiểu chữ '+name+' của '+family+' trên máy.');
    files.push(name+'.ttf');
    const data=new Uint8Array(await (await font.blob()).arrayBuffer());
    pdfMake.addVirtualFileSystem({[files[i]]:{data}});
  }
  return files;
}

async function bundledFile(url:string,name:string){
  const result=await fetch(url);
  if(!result.ok)throw Error(await result.text());
  pdfMake.addVirtualFileSystem({[name]:{data:new Uint8Array(await result.arrayBuffer())}});
  return name;
}

async function install(face:Face){
  const family=docsFonts[face];
  const files=face==='roboto'
    ?await Promise.all(robotoFiles.map((url,i)=>bundledFile(url,'Roboto'+i+'.ttf')))
    :await localFiles(face);
  if(face!=='unicode')await bundledFile(symbols,'Marks.ttf');
  const mark=face==='unicode'?files[0]:'Marks.ttf';
  pdfMake.addFonts({
    [family]:{normal:files[0],bold:files[1],italics:files[2],bolditalics:files[3]},
    [family+'Marks']:{normal:mark,bold:mark,italics:mark,bolditalics:mark}
  });
}

export async function pdfEngine(choice:DocsFont){
  const face=choice==='original'?'unicode':choice;
  if(!pending.has(face))pending.set(face,install(face).catch(error=>{pending.delete(face);throw error;}));
  await pending.get(face);
  return {engine:pdfMake,family:docsFonts[face]};
}
