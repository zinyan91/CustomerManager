// @vitest-environment jsdom
import {it,vi,expect,afterEach} from 'vitest';
import {pdfEngine} from './bm11PdfFonts';

afterEach(()=>vi.unstubAllGlobals());

it('không tự đổi phông khi Docs không được đọc phông đã chọn',async()=>{
  const query=vi.fn(async()=>[]);
  vi.stubGlobal('queryLocalFonts',query);
  for(const [choice,family,normal] of [
    ['arial','Arial','ArialMT'],['unicode','Arial Unicode MS','ArialUnicodeMS'],
    ['times','Times New Roman','TimesNewRomanPSMT'],['original','Arial Unicode MS','ArialUnicodeMS']
  ] as const){
    await expect(pdfEngine(choice)).rejects.toThrow(family);
    expect(query).toHaveBeenLastCalledWith({postscriptNames:expect.arrayContaining([normal])});
  }
});
