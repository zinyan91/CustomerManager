import {expect,it} from 'vitest';
import {bankCount,bankTotals,editBankRows} from './bm11Banks';
import {applicantOutput} from './bm11Layout';

it('cộng mức cấp và dư nợ, khoản chung chỉ tính một lần',()=>{
  const data={'154.0':'X','155.0':'X','160.0':'1200','161.0':'0','165.0':'X','170.0':'200','171.0':'100'};
  expect(bankTotals(data,0)).toEqual(['1200','0']);
  expect(bankTotals(data,1)).toEqual(['1400','100']);
  expect(bankTotals(data)).toEqual(['1400','100']);
  expect(applicantOutput(data)['160.0']).toBe('1,200');
});

it('mở nháp cũ, xóa và thêm dòng không để sót dữ liệu',()=>{
  const data={'159.0':'BIDV','160.0':'50','169.0':'ACB','171.0':'20','172.0':'01/02/2027'};
  expect(bankCount(data)).toBe(2);
  const first=editBankRows(data,'0');
  expect(bankCount(first)).toBe(1);
  expect(first).toMatchObject({'159.0':'ACB','162.0':'01/02/2027'});
  expect(bankTotals(first)).toEqual(['','20']);
  expect(bankCount(editBankRows(first,'add'))).toBe(2);
  expect(bankTotals(editBankRows(first,'0'))).toEqual(['','']);
  expect(bankCount(editBankRows({bankCount:'4'},'add'))).toBe(4);
});
