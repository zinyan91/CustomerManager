import { expect, it } from 'vitest';
import type { KqkdSheet } from '../../../types/businessResult';
import { businessTrends, incomeTrends } from '../businessTrends';
import { compareMeasures, selectPeriods } from '../compareMeasures';
import { loanMeasures } from '../creditMeasures';
import { reportPeriodHints } from '../reportPeriodHints';

const today = '2026-12-17';
const sheet: KqkdSheet = {
  title: '', subtitle: '', unitNote: 'triệu',
  columns: [
    { kind: 'value', id: 'a', label: '30/11/2026' },
    { kind: 'value', id: 'b', label: '15/12/2026' },
    { kind: 'value', id: 'c', label: '17/12/2026' },
    { kind: 'value', id: 'p', label: 'KH 2026' },
    { kind: 'gap', id: 'gap', label: 'GAP', plan: 'p' },
  ],
  rows: [
    { id: 'd', label: 'Dư nợ', unit: 'triệu', sub: false, cumulative: false, values: { a: 100, b: 90, c: 110, p: 120 } },
    { id: 'f', label: 'Phí', unit: 'triệu', sub: false, cumulative: true, values: { a: 5, b: 2, c: 10, p: 20 } },
  ],
};

it.each([
  ['so sánh dữ liệu giữa 30/11 và 16/12', ['2026-11-30','2026-12-16']],
  ['dư nợ 16/12 so với tháng 11 vừa rồi giảm bao nhiêu, còn cách GAP bao nhiêu', ['2026-11','2026-12-16']],
  ['hôm qua so với tháng trước', ['2026-11','2026-12-16']],
  ['Hôm nay so với hôm qua', ['2026-12-16','2026-12-17']],
  ['2026-11-30 và 2026-12-16', ['2026-11-30','2026-12-16']],
  ['15/12/2026 so voi T11', ['2026-11','2026-12-15']],
])('đọc mốc theo lời hỏi %s', (text, expected) => {
  expect(reportPeriodHints(text,today)).toEqual(expected);
});

it('không đổi ngày 16 thành ngày chốt khác', () => {
  const result = businessTrends(sheet, ['2026-11','2026-12-16'], 'du no');
  expect(result.dienBien[1]).toMatchObject({ thieuDuLieu: true, mocTruocGanNhat: '2026-12-15' });
  expect(result.gapTheoKy).toHaveLength(1);
});

it('giữ mục tiêu năm khi kỳ đã chốt thiếu thực hiện, không lùi về kỳ trước trong tháng', () => {
  const missing = structuredClone(sheet);
  missing.rows[0].values.c = null;
  const result = businessTrends(missing, ['2026-12'], 'du no');
  expect(result.dienBien[0].ky).toBe('2026-12-17');
  expect(result.gapTheoKy[0]).toMatchObject({
    ngay: '2026-12-17', mucTieu: 120, thucHien: null, keHoachTruThucHien: null, hoanThanhPhanTram: null,
  });
});

it('GAP dùng đúng ngày chốt và quy tắc số dư, cộng dồn', () => {
  const result = businessTrends(sheet, ['2026-12-15','2026-11'], '');
  expect(result.dienBien[1].chiTieu?.[0]).toMatchObject({ chenhLech: -10, thayDoiPhanTram: -10, xuHuong: 'giảm' });
  expect(result.gapTheoKy.map(item => item.keHoachTruThucHien)).toEqual([20,15,30,13]);
});

it('không chia cho 0 hoặc nhầm lũy kế với tháng', () => {
  const result = incomeTrends([{ code:'1',unit:'A',day:'2026-02-28',rows:[{label:'Thu',values:[0,25,...Array(10).fill(null),99]}] }], [], '');
  const row = result[0].dienBien[1].chiTieu?.[0];
  expect(row).toMatchObject({ giaTri:25, chenhLech:25 });
  expect(row).not.toHaveProperty('thayDoiPhanTram');
});

it('thu chi không dùng mốc cuối tháng khi hỏi ngày chưa nạp', () => {
  const results = incomeTrends([{code:'1',unit:'A',day:'2026-02-28',rows:[{label:'Thu',values:[0,25]}]}],
    ['2026-02-16','2026-02-28'],'');
  expect(results[0].dienBien[0].thieuDuLieu).toBe(true);
  expect(results[0].dienBien[1].chiTieu?.[0].giaTri).toBe(25);
});

it('chọn lần chốt cuối mỗi tháng, thay đổi lãi suất theo điểm phần trăm', () => {
  const days = ['2026-11-30','2026-12-09','2026-12-15'];
  const periods = selectPeriods(days, []);
  expect(periods.map(p=>p.day)).toEqual([days[0],days[2]]);
  const series = new Map(days.map((day,i)=>[day,[{ name:'LS', unit:'%', value: 5+i }]]));
  expect(compareMeasures(periods,series)[1].chiTieu?.[0]).toMatchObject({ chenhLech:2,donViChenhLech:'điểm phần trăm' });
});

it('lãi suất bình quân chỉ lấy khoản có lãi suất và dư nợ dương', () => {
  const base = { customerName:'A', customerCode:'1', unitCode:'1', account:'1', balance:null, maturity:null,nextRateDate:null,nextDueDate:null };
  const data = loanMeasures([{...base,convertedBalance:100,rate:5},{...base,convertedBalance:300,rate:9},{...base,convertedBalance:10,rate:null}]);
  expect(data.at(-1)?.value).toBe(8);
});
