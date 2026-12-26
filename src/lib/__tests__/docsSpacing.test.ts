// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {parseSpacing,spacingCss,wordSpacing,spacingInput,spacingFields} from '../docsSpacing';
import {spaceWordParagraphs} from '../docsWordSpacing';
import {spacePdfParagraphs} from '../docsPdfSpacing';
import {setSpacing,readSpacing} from '../docsSpacingStore';
import {formatWordBytes} from '../docsWordFont';
import {htmlToDocx} from '../docxWriter';
import JSZip from 'jszip';

const value={line:1.15,before:0,after:6};
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});

it('giữ 0 pt, bỏ giá trị ngoài phạm vi và khôi phục mẫu',()=>{
  expect(spacingInput('1,15',spacingFields[0])).toBe(1.15);
  expect(spacingInput('1.15',spacingFields[0])).toBe(1.15);
  expect(spacingInput('',spacingFields[0])).toBeUndefined();
  expect(spacingInput('0',spacingFields[1])).toBe(0);
  expect(spacingInput('-3',spacingFields[1])).toBeNull();
  expect(parseSpacing('{"before":0,"after":-1,"line":9}')).toEqual({before:0});
  expect(spacingCss({},'body')).toBe('');
  expect(spacingCss(value,'body')).toContain('margin-top:0pt');
  expect(wordSpacing(value)).toMatchObject({line:276,before:0,after:120,lineRule:'auto'});
  expect(spaceWordParagraphs('<p/>',{})).toBe('<p/>');
});

it('Word chỉ chỉnh đoạn văn, giữ giãn ký tự và canh lề',()=>{
  const xml='<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:spacing w:lineRule="exact" w:beforeLines="100"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:spacing w:val="12"/></w:rPr><w:t>Thử</w:t></w:r></w:p></w:body></w:document>';
  const out=spaceWordParagraphs(xml,value);
  expect(out).toContain('w:line="276"');
  expect(out).not.toContain('beforeLines');
  expect(out).toContain('w:val="12"');
  expect(out).toContain('w:val="center"');
});

it('áp dụng cho Word cả khi dùng phông gốc, đặt lại không ảnh hưởng CRM',async()=>{
  vi.stubEnv('MODE','docs');
  const store=new Map<string,string>();
  vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)});
  setSpacing(value);
  expect(readSpacing()).toEqual(value);
  const bytes=htmlToDocx('<p>Ngày tháng</p>');
  const zip=await JSZip.loadAsync(await formatWordBytes(bytes,'original'));
  expect(await zip.file('word/document.xml')!.async('string')).toContain('w:after="120"');
  vi.stubEnv('MODE','development');
  expect(readSpacing()).toEqual({});
  vi.stubEnv('MODE','docs');
  setSpacing({});
  expect(await formatWordBytes(bytes,'original')).toBe(bytes);
});

it('PDF giữ lề ngang, khoảng ký và chân trang, không thêm khoảng cách vào từng chữ',()=>{
  const text={text:[{text:'A'},'B'],margin:[8,1,10,2] as [number,number,number,number]};
  const sign={text:' ',marginBottom:50};
  const footer={text:'Trang 1/1'};
  spacePdfParagraphs({content:[{stack:[text,sign]}],footer},value);
  expect(text).toMatchObject({lineHeight:1.15,margin:[8,0,10,6]});
  expect(text.text[0]).toEqual({text:'A'});
  expect(sign.marginBottom).toBe(50);
  expect(footer).toEqual({text:'Trang 1/1'});
});
