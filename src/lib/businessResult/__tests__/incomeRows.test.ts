import { expect, it } from 'vitest';
import { incomeRows } from '../incomeRows';

it('ẩn nhóm đến đúng ranh giới, giữ lựa chọn riêng của con khi mở nhóm', () => {
  const rows = ['A. Thu','A1. Lãi','I. Cho vay','1. Thu','a. Chi tiết','A2. Dịch vụ','B. Chi','I. Chi phí','1. Nhân viên']
    .map(label => ({label, values: []}));
  const all = incomeRows(rows, []);
  expect(all.map(r => r.depth)).toEqual([0,1,2,3,4,1,0,1,2]);
  const hidden = incomeRows(rows, [all[1].id, all[4].id]);
  expect(hidden.map(r => r.visible)).toEqual([true,false,false,false,false,true,true,true,true]);
  expect(incomeRows(rows, [all[4].id]).filter(r => !r.visible).map(r => r.label)).toEqual(['a. Chi tiết']);
});
