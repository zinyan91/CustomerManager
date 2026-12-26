// @vitest-environment jsdom
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { emptyCommon } from '../../registry/types';
import { buildBm02Html, type Bm02Specific } from '../../registry/templates/bm02ToTrinhGiaiNgan';
import { Bm02SpecificForm } from '../Bm02SpecificForm';
import { bm02Spouse } from '../../../../lib/bm02Customer';
import { htmlToDocx } from '../../../../lib/docxWriter';
import { zipPart } from '../../../../lib/__tests__/zipRead';

vi.mock('../../../../hooks/useCustomerOptions', () => ({
  useCustomerOptions: () => ({customers:[
    { Id:1, FullName:'An', KhlqRelationship:'Vợ / Chồng', SpouseName:'Bình', CifKhlq:'00123', SpouseNationalId:'000123456789' },
    { Id:2, FullName:'Chi', MaritalStatus:'Đã kết hôn', KhlqRelationship:'Người bảo lãnh', SpouseName:'Dũng', CifKhlq:'999' },
  ]}),
}));
vi.mock('../../../ui/CustomerPicker', () => ({
  CustomerPicker: ({onSelectCustomer}: {onSelectCustomer:(id:number)=>void}) => <>
    <button onClick={()=>onSelectCustomer(1)}>An</button>
    <button onClick={()=>onSelectCustomer(2)}>Chi</button>
  </>,
}));

function Editor() {
  const [s,set] = useState<Bm02Specific>({sections:[]});
  return <Bm02SpecificForm common={emptyCommon()} specific={s} patch={p=>set(old=>({...old,...p}))}/>;
}

it('điền đúng hôn phối, giữ chỉnh sửa khi đổi tab và xóa thông tin cũ khi đổi khách hàng', () => {
  render(<Editor/>);
  fireEvent.click(screen.getByText('An'));
  for (const value of ['Bình','00123','000123456789']) expect(screen.getByDisplayValue(value)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Họ tên hôn phối'),{target:{value:'Bình An'}});
  for (const name of ['Đánh giá hồ sơ','Khách hàng']) fireEvent.mouseDown(screen.getByRole('tab',{name}),{button:0});
  expect(screen.getByDisplayValue('Bình An')).toBeTruthy();
  fireEvent.click(screen.getByText('Chi'));
  for (const label of ['Họ tên hôn phối','CIF hôn phối','CCCD hôn phối']) {
    expect((screen.getByLabelText(label) as HTMLInputElement).value).toBe('');
  }
});

it('đọc hồ sơ đã kết hôn cũ và chỉ in thông tin hôn phối có dữ liệu', () => {
  const s = bm02Spouse({MaritalStatus:'Đã kết hôn',SpouseName:'An & Bình',CifKhlq:'00012',SpouseNationalId:'000000123456'});
  const html = buildBm02Html(undefined,s);
  expect(html).toContain('An &amp; Bình');
  const xml = zipPart(htmlToDocx(html),'word/document.xml');
  for (const value of ['An &amp; Bình','00012','000000123456']) expect(xml).toContain(value);
  expect(buildBm02Html(undefined,bm02Spouse())).not.toMatch(/hôn phối/i);
});
