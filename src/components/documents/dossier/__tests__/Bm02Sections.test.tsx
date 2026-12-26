// @vitest-environment jsdom
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { it, expect } from 'vitest';
import type { Bm02Options } from '../../../../lib/bm02';
import { Bm02Tabs } from '../Bm02Tabs';

function Editor() {
  const [s,set] = useState<Bm02Options>({sections:[]});
  return <Bm02Tabs customer="KH" branch="ĐV" proposal="GN" review="ĐG" s={s} patch={p=>set(old=>({...old,...p}))}/>;
}

it('đổi phương thức, chọn nhiều phần và giữ dòng khi tạm ẩn bảng', () => {
  render(<Editor/>);
  const click = (label: string) => fireEvent.click(screen.getByLabelText(label));
  const menu = screen.getByRole('combobox',{name:'Chọn nội dung tờ trình'});
  const add = (value: string) => fireEvent.change(menu,{target:{value}});
  expect(screen.queryByLabelText('Số CMT')).toBeNull();
  add('single');
  fireEvent.change(screen.getByLabelText('Số CMT'),{target:{value:'CMT-01'}});
  add('loan');
  const switchTab = (name: string) => fireEvent.mouseDown(screen.getByRole('tab',{name}), {button:0});
  expect(screen.queryByDisplayValue('CMT-01')).toBeNull();
  expect(screen.getByRole('tab',{selected:true}).textContent).toBe('Cho vay');
  click('Tiền mặt');
  expect(screen.queryByLabelText('Ngân hàng thụ hưởng')).toBeNull();
  expect(screen.getByLabelText('Họ tên bên nhận tiền')).toBeTruthy();
  click('Chuyển khoản');
  expect(screen.queryByLabelText('Họ tên bên nhận tiền')).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
  add('guarantee');
  add('revolving');
  expect(within(menu).queryByRole('option',{name:'Hạn mức từng lần'})).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
  switchTab('Hạn mức từng lần');
  expect(screen.getByDisplayValue('CMT-01')).toBeTruthy();
  const table = screen.getByRole('tabpanel',{name:'Hạn mức từng lần'});
  fireEvent.click(within(table).getByText('Thêm dòng'));
  fireEvent.change(within(table).getAllByLabelText('Số CMT')[1],{target:{value:'CMT-02'}});
  click('Bỏ mục Hạn mức từng lần');
  expect(screen.queryByDisplayValue('CMT-02')).toBeNull();
  add('single');
  expect(screen.getByDisplayValue('CMT-02')).toBeTruthy();
  expect(screen.getByRole('tab',{name:'Hạn mức tuần hoàn'})).toBeTruthy();
  switchTab('Bảo lãnh');
  expect(screen.getByLabelText('Loại bảo lãnh')).toBeTruthy();
});
