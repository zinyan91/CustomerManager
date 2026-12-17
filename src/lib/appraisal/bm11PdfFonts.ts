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
type LocalFace={postscriptName:string;blob:()=>Promise<Blob>};
type FontWindow=Window & {queryLocalFonts?:(options:{postscriptNames:string[]})=>Promise<LocalFace[]>};
const pending=new Map<Face,Promise<void>>();

async function localFiles(face:keyof typeof names){
  const family=docsFonts[face];
  const browser=window as FontWindow;
  if(!browser.queryLocalFonts)throw Error('Trình duyệt không hỗ trợ đọc phông trên máy. Hãy mở Docs bằng Chrome hoặc Edge để dùng '+family+'.');
  const fonts=await browser.queryLocalFonts({postscriptNames:names[face]});
  if(!fonts.length)throw Error('Không đọc được '+family+'. Kiểm tra phông đã cài và quyền truy cập phông chữ của Docs.');
  const files=names[face].map(name=>name+'.ttf');
  for(const [i,name] of names[face].entries()){
    const font=fonts.find(f=>f.postscriptName===name);
    if(!font)throw Error('Không tìm thấy kiểu chữ '+name+' của '+family+' trên máy.');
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
