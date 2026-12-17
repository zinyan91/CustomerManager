// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { render, cleanup, fireEvent, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { appraisalForms } from './registry';
import type { TemplateMap } from '../../../types/appraisal';

afterEach(cleanup);

it('mỗi mẫu có component riêng', () => {
  expect(new Set(Object.values(appraisalForms)).size).toBe(7);
});

it.each(Object.keys(appraisalForms))('hiển thị đúng trường và cập nhật riêng từng trang của %s', id => {
  const Form = appraisalForms[id];
  const map: TemplateMap = JSON.parse(readFileSync('apps/standalone/appraisal/' + id + '.json', 'utf8'));
  const change = vi.fn();
  const pages = new Set(map.fields.map(f => f.page));
  expect(new Set(map.fields.map(f => f.id)).size).toBe(map.fields.length);
  if (id==='BM11') {
    const view=render(<Form fields={map.fields} change={change} focus={vi.fn()} values={{partner:'yes',bankCount:'4'}}/>);
    expect(view.queryByLabelText('Ngày ký')).toBeNull();
    expect(view.container.querySelectorAll('input,textarea')).toHaveLength(map.fields.filter(f=>![4,5,10,11,13].includes(f.section)).length+1);
    fireEvent.change(view.getByLabelText('Đơn vị trình'),{target:{value:'Thử'}});
    expect(change).toHaveBeenLastCalledWith('unit','Thử');
    fireEvent.click(view.getAllByLabelText(map.fields.find(f=>f.section===14 && f.check)!.label)[0]);
    expect(change).toHaveBeenLastCalledWith(map.fields.find(f=>f.section===14 && f.check)!.id,'X');
    return;
  }
  for (const page of pages) {
    const fields = map.fields.filter(f => f.page === page);
    const view = render(<Form fields={fields} change={change} focus={vi.fn()} values={id==='BM06'?{'81.1':'X','91.1':'X','114.rows':'2','156.rows':'2'}:{}} />);
    const inputs = view.container.querySelectorAll('input');
    if (page === 1) {
      expect(view.getByLabelText('Đơn vị trình')).toBeTruthy();
      fireEvent.change(view.getByLabelText(id==='BM22'||id==='BM23'?'Ngày thông báo':'Ngày trình'),{target:{value:'2026-12-16'}});
      expect(change).toHaveBeenCalledWith('date','2026-12-16');
    }
    if (id === 'BM06' && page === 1) {
      expect(view.getByLabelText('Ngày trình')).toBeTruthy();
      expect(view.getByLabelText('Goá')).toBeTruthy();
      fireEvent.click(view.getByText('Thêm khoản cấp tín dụng'));
      expect(change).toHaveBeenCalledWith('loans',expect.stringContaining('VND'));
    } else if (id === 'BM06' && page === 2) {
      expect(view.container.querySelectorAll('input,select')).toHaveLength(fields.length+1);
      expect(view.getByLabelText('Biên độ sinh lời từ cho vay')).toBeTruthy();
    } else if (id === 'BM06' && page === 3) {
      expect(view.queryByLabelText('Chi tiết sản xuất')).toBeNull();
      expect(view.container.querySelectorAll('input,select')).toHaveLength(fields.length-6);
      fireEvent.change(view.getByLabelText('TCTD 1'),{target:{value:'ACB'}});
      expect(change).toHaveBeenLastCalledWith('156.0','ACB');
      view.unmount();
      continue;
    } else expect(inputs.length).toBe(fields.length - (page===1 && id==='BM09' ? 2 : 0));
    const first = fields.find(f => f.section === Math.min(...fields.map(x => x.section)))!;
    if (first.check) fireEvent.click(inputs[0]);
    else fireEvent.change(inputs[0], { target: { value: 'Thử' } });
    expect(change).toHaveBeenLastCalledWith(page===1?'unit':first.id, first.check ? 'X' : 'Thử');
    view.unmount();
  }
});

it('BM11 nhóm giới tính và hôn nhân theo từng người đồng vay',()=>{
  const map:TemplateMap=JSON.parse(readFileSync('apps/standalone/appraisal/BM11.json','utf8'));
  const Form=appraisalForms.BM11;
  const change=vi.fn();
  const view=render(<Form fields={map.fields.filter(f=>f.section===2)} change={change} focus={vi.fn()} values={{'104.0':'X','121.1':'X'}}/>);
  expect(view.container.querySelectorAll('input')).toHaveLength(30);
  for(const [i,person] of ['Người 1','Người 2'].entries()){
    const section=within(view.getByRole('group',{name:person}));
    const gender=within(section.getByRole('group',{name:'Giới tính'}));
    const marriage=within(section.getByRole('group',{name:'Tình trạng hôn nhân'}));
    expect(gender.getAllByRole('checkbox')).toHaveLength(2);
    expect(marriage.getAllByRole('checkbox')).toHaveLength(3);
    expect((gender.getByLabelText('Nam') as HTMLInputElement).checked).toBe(i===0);
    expect((marriage.getByLabelText('Chưa kết hôn') as HTMLInputElement).checked).toBe(i===1);
    fireEvent.click(gender.getByLabelText('Nữ'));
    expect(change).toHaveBeenLastCalledWith((104+i)+'.1','X');
    fireEvent.click(marriage.getByLabelText('Ly hôn/góa'));
    expect(change).toHaveBeenLastCalledWith((120+i)+'.2','X');
  }
});


it('BM11 giữ hai hàng ngân hàng và đúng mã ô nhập trên Word',()=>{
  const map:TemplateMap=JSON.parse(readFileSync('apps/standalone/appraisal/BM11.json','utf8'));
  const Form=appraisalForms.BM11;
  const change=vi.fn();
  const view=render(<Form fields={map.fields.filter(f=>f.section===12)} change={change} focus={vi.fn()} values={{}}/>);
  const rows=within(view.getByRole('table')).getAllByRole('row');
  expect(rows).toHaveLength(2);
  expect(within(rows[0]).getAllByRole('checkbox')).toHaveLength(4);
  expect(within(rows[1]).getAllByRole('checkbox')).toHaveLength(6);
  fireEvent.change(view.getByLabelText(/Ngày nhận đủ hồ sơ/),{target:{value:'16/12/2026'}});
  expect(change).toHaveBeenLastCalledWith('363.0','16/12/2026');
  fireEvent.click(view.getByLabelText(/Khác \(Vui lòng ghi rõ\)/));
  expect(change).toHaveBeenLastCalledWith('372.3','X');
  fireEvent.change(view.getByLabelText('Phương thức khác'),{target:{value:'Hội thảo'}});
  expect(change).toHaveBeenLastCalledWith('372.0','Hội thảo');
});

it('BM06 xếp thông tin theo hàng và giữ đúng khóa của từng người',()=>{
  const map:TemplateMap=JSON.parse(readFileSync('apps/standalone/appraisal/BM06.json','utf8'));
  const Form=appraisalForms.BM06;
  const change=vi.fn();
  const view=render(<Form fields={map.fields.filter(f=>f.section===1)} values={{partner:'yes'}} change={change} focus={vi.fn()}/>);
  for(const [person,id] of [['người vay','27.0'],['người hôn phối','28.0']]){
    const row=(label:string)=>view.getByLabelText(label+' '+person).parentElement?.parentElement;
    expect(row('Họ tên')).toBe(row('Ngày sinh'));
    expect(row('Họ tên')).toBe(row('Điện thoại'));
    expect(row('Số CCCD/Hộ chiếu')).toBe(row('Ngày cấp'));
    expect(row('Họ tên')).not.toBe(row('Ngày cấp'));
    fireEvent.change(view.getByLabelText('Điện thoại '+person),{target:{value:'0900'}});
    expect(change).toHaveBeenLastCalledWith(id,'0900');
  }
  expect(view.container.querySelectorAll('input')).toHaveLength(map.fields.filter(f=>f.section===1).length);
});
