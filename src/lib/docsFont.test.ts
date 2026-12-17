import { expect,it } from 'vitest';
import { resolveDocsFont, wordFontXml } from './docsFont';

it('chỉ áp dụng lựa chọn phông trong Docs',()=>{
  for (const mode of ['office','production','reports','tracuu','test']) expect(resolveDocsFont(mode,'arial')).toBe('original');
  expect(resolveDocsFont('docs',null)).toBe('unicode');
  expect(resolveDocsFont('docs','roboto')).toBe('roboto');
  expect(resolveDocsFont('office','roboto')).toBe('original');
  expect(resolveDocsFont('docs','times')).toBe('times');
  expect(resolveDocsFont('docs','original')).toBe('original');
});
it('giữ ký hiệu và chữ khi thay phông',()=>{
  const xml='<w:rFonts w:ascii="Wingdings"/><w:rFonts w:asciiTheme="minorHAnsi"/><w:t>Hồ sơ</w:t>';
  expect(wordFontXml(xml,'original')).toBe(xml);
  const next=wordFontXml(xml,'arial');
  expect(next).toContain('Wingdings');
  expect(next).toContain('w:ascii="Arial"');
  expect(next).toContain('<w:t>Hồ sơ</w:t>');
});
