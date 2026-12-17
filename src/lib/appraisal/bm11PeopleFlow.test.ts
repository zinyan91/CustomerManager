import {it,expect} from 'vitest';
import {peopleTables} from './bm11PdfPeople';
import {peopleRows} from './bm11PeopleRows';

it('giữ độ rộng cột Tiêu chí ở cả hai bảng',()=>{
  for(const solo of [true,false]){
    const tables=peopleTables({},solo);
    expect(tables).toHaveLength(2);
    for(const item of tables)expect(item).toMatchObject({table:{widths:expect.arrayContaining([115.5])}});
  }
});

it('chỉ giữ dòng chấm khi để trống số tiền',()=>{
  const lines=peopleRows({'64.0':'50,000,000','68.0':'0'},true).flatMap(r=>r.cells.flat());
  expect(lines).toContainEqual({text:'Lương: 50,000,000 đồng'});
  expect(lines).toContainEqual({text:'Tổng cộng: 0 đồng'});
  expect(lines).toContainEqual({text:'Kinh doanh: ',amount:''});
});
