import { it, expect } from 'vitest';
import { bm06Values, editBM06, newLoan } from './bm06';

it('giữ từng khoản cùng loại và tách loại tiền', () => {
  const rows = [newLoan(), newLoan(), { ...newLoan(), kind: 'Thẻ tín dụng', currency: 'USD' }];
  const values = bm06Values({ loans: JSON.stringify(rows), date: '2026-12-16' });
  expect(JSON.parse(values.loans).map((r: {currency:string}) => r.currency)).toEqual(['VND','VND','USD']);
  expect(values).toMatchObject({'1.0':'Ngày 16 tháng 12 năm 2026','0.0':'TTKD Nguyễn Ảnh Thủ'});
});
it('chọn Goá và bỏ chi tiết đã bỏ chọn', () => {
  expect(editBM06({'30.1':'X'}, '31.0', 'X')['30.1']).toBe('');
  expect(editBM06({'198.1':'May'}, '198.0','')['198.1']).toBe('');
});
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { fillLoans } from './bm06Word';

it('xuất thêm dòng thứ tư trong đúng bảng Word và giữ bảng tiếp theo', async () => {
  const zip = await JSZip.loadAsync(readFileSync('apps/standalone/appraisal/BM06.docx'));
  const xml = await zip.file('word/document.xml')!.async('string');
  const loan = { ...newLoan(), kind: 'Vay dài hạn', limit: '120.000.000' };
  const result = fillLoans(xml, JSON.stringify([loan, loan, { ...loan, kind: 'Thẻ tín dụng' }, { ...loan, kind: 'A & B', currency:'USD' }]));
  expect(result.match(/>Vay dài hạn</g)).toHaveLength(2);
  expect(result).toContain('>Thẻ tín dụng<');
  expect(result).toContain('>A &amp; B<');
  expect(result).toContain('>USD<');
  expect(result.match(/<w:tr /g)?.length).toBe(xml.match(/<w:tr /g)!.length + 1);
  expect(result.slice(result.indexOf('Tổng HMTD'))).toEqual(xml.slice(xml.indexOf('Tổng HMTD')));
});

it('BM06 tính tổng CIC riêng từng người, giữ số 0 và định dạng tiền',()=>{
  let v=editBM06({},'115.0','1200000');
  v=editBM06(v,'123.0','50000');
  v=editBM06(v,'157.0','0');
  expect(v).toMatchObject({'115.0':'1,200,000','118.0':'1,200,000','125.0':'50,000','129.0':'1,200,000','130.0':'50,000','132.0':'1,250,000','174.0':'0'});
  expect(editBM06(v,'115.0','')['132.0']).toBe('50,000');
});
it('BM06 phân biệt quá hạn hiện tại và lịch sử 12 kỳ',()=>{
  let v=editBM06({'73.0':'X','73.1':'7','76.0':'X','78.0':'X','78.1':'2'},'72.0','X');
  expect(v).toMatchObject({'73.0':'','73.1':'','78.1':'2'});
  v=editBM06(v,'75.0','X');
  expect(v).toMatchObject({'76.0':'','78.0':'','78.1':''});
});

it('CIC BM06 thêm và xóa riêng từng người, dịch cả nhóm nợ và tính lại tổng',()=>{
  let v=editBM06({'114.0':'ACB','115.0':'100','156.0':'BIDV','157.0':'500'},'114.rows','add');
  expect(v['114.rows']).toBe('2');
  v=editBM06(v,'121.0','VIB');
  v=editBM06(v,'114.rows','add');
  v=editBM06(v,'114.row2.0','Agribank');
  v=editBM06(v,'114.row2.5','2');
  v=editBM06(v,'114.row2.1','1200');
  expect(v['132.0']).toBe('1,300');
  v=editBM06(v,'114.rows','0');
  expect(v).toMatchObject({'114.0':'VIB','121.0':'Agribank','126.0':'2','132.0':'1,200','156.0':'BIDV','157.0':'500'});
  expect(v['114.row2.0']).toBeUndefined();
});
