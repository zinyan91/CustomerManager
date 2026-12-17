import {it,expect} from 'vitest';
import {calculateMoney,displayMoney} from './bm11Money';
import {applicantOutput} from './bm11Layout';

it('tổng riêng theo người, không cộng trùng thu nhập CRM',()=>{
  const crm={'68.0':'9000000','75.0':'0'};
  expect(calculateMoney(crm)).toEqual(crm);
  expect(calculateMoney({...crm,'64.0':'12,000,000','66.0':'19.500.000','71.0':'3500000',
    '79.0':'800','80.0':'400','82.0':'0','86.0':'650','88.0':'300','92.0':'10'}))
    .toMatchObject({'68.0':'31500000','75.0':'3500000','81.0':'1200','84.0':'0','90.0':'950','95.0':'10'});
  expect(calculateMoney({...crm,'64.0':''},'64.0')['68.0']).toBe('');
});
it('tính diện tích thập phân và tổng cả hai khoản, xóa số lượng',()=>{
  const values=calculateMoney({'222.0':'1200000','223.0':'12,5','228.0':'250000','229.0':'2.5'});
  expect(applicantOutput(values)).toMatchObject({'222.0':'1,200,000','224.0':'15,000,000','230.0':'625,000','233.0':'15,625,000'});
  const single=calculateMoney({...values,'229.0':''},'229.0');
  expect(single).toMatchObject({'230.0':'','233.0':'15000000'});
  expect(calculateMoney({...single,'222.0':''},'222.0')['233.0']).toBe('');
});
it('giữ số 0 và các tổng cũ thiếu chi tiết, không làm mất độ chính xác',()=>{
  expect(displayMoney('0')).toBe('0');
  expect(displayMoney('')).toBe('');
  expect(calculateMoney({'224.0':'5000','228.0':'0','229.0':'1'})).toMatchObject({'224.0':'5000','230.0':'0','233.0':'5000'});
  expect(calculateMoney({'86.0':'9007199254740992','87.0':'1'})['90.0']).toBe('9007199254740993');
});

it('BM11 tính vốn kinh doanh, cho sửa tổng và giữ số của nháp cũ',()=>{
  const initial=calculateMoney({'251.1':'9000000','255.0':'1000000'},'255.0');
  expect(initial['251.0']).toBe('10000000');
  expect(calculateMoney({...initial,'255.0':'0'},'255.0')['251.0']).toBe('9000000');
  const manual=calculateMoney({...initial,'251.0':'12000000'},'251.0');
  expect(calculateMoney({...manual,'255.0':'2000000'},'255.0')['251.0']).toBe('12000000');
  expect(calculateMoney({'251.0':'90','251.1':'20','255.0':'10'})['251.0']).toBe('90');
});
it('BM11 dự kiến lãi lỗ, định dạng phần 8 khi xuất và để trống nếu thiếu chi phí',()=>{
  const raw={'259.0':'1000','260.0':'3500','257.0':'-7000','251.1':'0','255.0':'6500'};
  const computed=calculateMoney(raw);
  expect(applicantOutput(computed)).toMatchObject({'259.0':'1,000','260.0':'3,500','261.0':'-2,500','257.0':'-7,000','251.0':'6,500'});
  expect(calculateMoney({...computed,'260.0':''},'260.0')['261.0']).toBe('');
  expect(calculateMoney({'259.0':'0','260.0':'0'})['261.0']).toBe('0');
});
