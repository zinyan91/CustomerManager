import { expect, it, vi } from 'vitest';
import { read } from 'xlsx';
import { exportTools } from '../tools/xuatTepFelix';
import type { FelixFile } from '../exports/pageFile';
import { pickPeriod, tableBook, tableSheet } from '../exports/tableBook';
import { workbookLayouts, workbookPages } from '../exports/workbookPages';
import { rateWorkbook } from '../exports/rateFiles';

const scope = { reports:false, kpi:false, rates:false, cof:false, progress:false, today:'2026-12-17', question:'Xuất bảng' };
const bridge = { deliver:vi.fn((_file:FelixFile) => true), current:vi.fn(() => 1) };

it('không cấp quyền xuất dữ liệu khi thiếu quyền màn hình, kể cả khi gọi trực tiếp', async () => {
  const { actions, declarations } = exportTools(bridge,scope);
  expect(declarations[0].parameters.properties.nguon.enum).toEqual(['dang-mo','bang-phan-tich']);
  await expect(actions.xuatTepFelix({ nguon:'huy-dong', dinhDang:'png' })).rejects.toThrow(/không khả dụng/);
  expect(exportTools(undefined,scope).actions).toEqual({});
});

it('tạo tệp Excel mở lại được, chuỗi bắt đầu bằng dấu bằng không trở thành công thức', async () => {
  const { actions } = exportTools(bridge,scope);
  await actions.xuatTepFelix({ nguon:'bang-phan-tich', dinhDang:'xlsx', cot:['Chỉ tiêu','Giá trị'], dong:[['=1+1','0']] });
  const { blob } = bridge.deliver.mock.calls.at(-1)![0];
  const sheet = read(await blob.arrayBuffer()).Sheets['Phân tích'];
  expect(sheet.A2.v).toBe('=1+1');
  expect(sheet.A2.f).toBeUndefined();
  expect(sheet.B2.v).toBe('0');
});

it('giữ nhãn cột và họ tên trên các trang ngang, giữ đủ dòng khi chia trang dọc', () => {
  const book = tableBook('KPI',[tableSheet('Điểm',['Họ và tên',...Array.from({length:12},(_,i)=>'Cột '+i)],
    Array.from({length:25},(_,i)=>['Tên '+i,...Array(12).fill(4)]))]);
  const pages = [...workbookPages(book.bytes)];
  expect(pages).toHaveLength(4);
  expect([...workbookLayouts(book.bytes)].every(({page}) => page.width > page.height)).toBe(true);
  expect(pages.at(-1)).toContain('Tên 24');
  expect(pages.at(-1)).toContain('Cột 9');
  expect(pages.every(page => page.includes('Họ và tên'))).toBe(true);
});

it('không tự chọn ngày khác và không lấy kỳ tương lai', () => {
  const dates = ['2026-12-09','2026-12-14','2026-12-31'];
  expect(pickPeriod(dates,x=>x,'2026-12',scope.today)).toBe('2026-12-14');
  expect(() => pickPeriod(dates,x=>x,'2026-12-16',scope.today)).toThrow();
});

it('tách bảng VOF và giữ đúng tỷ lệ phần trăm khi mở bằng Excel', () => {
  const input: Parameters<typeof rateWorkbook>[0] = {
    program:{ Id:1,Name:'Thử',Kind:'huy_dong',DocumentNumber:'01',EffectiveFrom:'2026-12-01',SourceVerified:true,AllowPrepayFeeWaive:false,AllowRateReduction:false },
    tiers: [{Id:1,ProgramId:1,Label:'6 tháng',SortOrder:1,Channel:'quay',RateAnnual:0.081},
      {Id:2,ProgramId:1,Label:'6 tháng',SortOrder:2,Channel:'ftp',RateAnnual:0.093}],
  };
  const ordinary = read(rateWorkbook(input).bytes);
  expect(ordinary.SheetNames).not.toContain('VOF');
  expect(ordinary.SheetNames).not.toContain('Liên hệ');
  const loan = read(rateWorkbook({ ...input, program: { ...input.program, Kind: 'cho_vay_ngan_han' },
    preparedBy: 'Tư vấn · 0900000000' }, [tableSheet('COF', ['Kỳ hạn'], [['12 tháng']])]).bytes);
  expect(loan.Sheets['Liên hệ'].A2.v).toBe('Tư vấn · 0900000000');
  expect(loan.Sheets.COF.A2.v).toBe('12 tháng');
  expect(loan.SheetNames).not.toContain('VOF');
  const internal = read(rateWorkbook({...input,includeFtp:true}).bytes);
  expect(internal.Sheets.VOF.G2.w).toBe('9.30%');
  expect(internal.Sheets['Lãi suất'].G2.w).toBe('8.10%');
});
