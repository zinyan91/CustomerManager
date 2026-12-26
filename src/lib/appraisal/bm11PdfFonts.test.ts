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
    expect(query).toHaveBeenCalledWith({postscriptNames:expect.arrayContaining([normal])});
  }
});

it('nhận đúng họ Arial Unicode MS khi trình duyệt chỉ có kiểu thường với tên khác', async()=>{
  const face={family:'Arial Unicode MS',style:'Regular',postscriptName:'ArialUnicodeMS-Regular',
    blob:async()=>({arrayBuffer:async()=>new ArrayBuffer(1)})};
  vi.stubGlobal('queryLocalFonts',async(options?:unknown)=>options?[]:[face]);
  expect((await pdfEngine('unicode')).family).toBe('Arial Unicode MS');
});
