import {it,expect} from 'vitest';
import {newProposal,updateProposal} from './proposal';
import type {Customer} from '../../types';

const customer:Customer={Id:1,FullName:'Mai',CifKh:'11',MaritalStatus:'Đã kết hôn',CifKhlq:'12',MonthlyIncome:0};
const spouse:Customer={Id:2,FullName:'An',CifKh:'12',MaritalStatus:'Đã kết hôn',MonthlyIncome:15000000,Phone:'01234',Address:'Huế'};
const people=[customer,spouse];

it('lấy hôn phối theo CIF, bỏ đúng thông tin liên quan khi gỡ',()=>{
  const a=newProposal('a',customer,people);
  expect(a.values).toMatchObject({'9.0':'An','27.0':'Huế','40.0':'01234','75.0':'15000000','68.0':'0'});
  const b=updateProposal(a,'spouse','',customer,people);
  expect(b.values.partner).toBe('');
  expect(b.values['75.0']).toBeUndefined();
  expect(b.values['9.0']).toBe('');
  expect(a.values['9.0']).toBe('An');
});

it('không chép phần chưa nhập, không giữ ngày cũ sau khi xóa',()=>{
  const a=newProposal('b',{...customer,CifKhlq:null,MaritalStatus:'Độc thân'},people);
  expect(a.values.partner).toBe('');
  expect(a.values['288.1']).toBeUndefined();
  const b=updateProposal(a,'date','2026-12-16',customer,people);
  expect(b.values['288.1']).toBe('ngày 16 tháng 12 năm 2026');
  expect(updateProposal(b,'date','',customer,people).values['288.1']).toBeUndefined();
});
