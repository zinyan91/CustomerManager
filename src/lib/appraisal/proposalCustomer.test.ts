import {it,expect} from 'vitest';
import {manualProposal} from './proposal';
import {proposalCustomer} from './proposalCustomer';

it('ánh xạ thông tin hai người vào một hồ sơ mới, giữ số 0 và CIF có số 0 đầu',()=>{
  const row=manualProposal('a',' An ','Bình',[]);
  Object.assign(row.values,{'21.0':'0123 4567 8901','22.0':'1/2/2023','26.0':'Huế','39.0':'0900000000','42.0':'a@example.org',
    '23.0':'012345678902','27.0':'Hà Nội','40.0':'0911111111','68.0':'0','75.0':'12,000,000'});
  const payload=proposalCustomer(row,'001','Đã kết hôn','002');
  expect(payload).toMatchObject({FullName:'AN',NationalId:'012345678901',IdCardIssueDate:'2023-02-01',Phone:'0900000000',
    Email:'a@example.org',Address:'Huế',MonthlyIncome:0,CifKh:'001',SpouseName:'BÌNH',SpouseNationalId:'012345678902',
    SpousePhone:'0911111111',KhlqAddress:'Hà Nội',SpouseIncome:12000000,CifKhlq:'002'});
  expect(payload.Id).toBeUndefined();
  expect(()=>proposalCustomer(row,'001','Đã kết hôn','001')).toThrow('trùng');
});

it('không có hôn phối và không tạo khi thiếu CIF hoặc sai ngày cấp',()=>{
  const row=manualProposal('b','Mai',undefined,[]);
  expect(proposalCustomer(row,'003','Độc thân','').SpouseName).toBeUndefined();
  expect(()=>proposalCustomer(row,'','Độc thân','')).toThrow('CIF');
  row.values['22.0']='31/02/2025';
  expect(()=>proposalCustomer(row,'003','Độc thân','')).toThrow('Ngày cấp');
});
