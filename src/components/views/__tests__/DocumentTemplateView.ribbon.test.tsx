// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { DocumentTemplateView } from '../DocumentTemplateView';

afterEach(cleanup);
const ribbon = () => within(screen.getByRole('group', { name: 'Biểu mẫu' }));
const openFolder = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const pick = (name:string) => fireEvent.click(ribbon().getByRole('button',{name}));
const included = (dossier:string) => ribbon().getByRole('checkbox',{name:`Gồm Giấy Cam Kết (${dossier})`}) as HTMLInputElement;

describe('Hồ sơ chứng từ — tab và ribbon',()=>{
  it('hiện tab và ribbon thay cho sidebar', () => {
    render(<DocumentTemplateView />);
    expect(screen.getByRole('tablist', { name: 'Bộ hồ sơ' })).toBeTruthy();
    expect(screen.getByRole('tabpanel', { name: 'Hồ sơ giải ngân' })).toBeTruthy();
    expect(document.querySelector('aside')).toBeNull();
  });
  it('chọn biểu mẫu từ ribbon cập nhật bản xem trước',()=>{
    render(<DocumentTemplateView />);
    openFolder('Vận hành tập trung');pick('BM02 - Tờ trình giải ngân');
    expect(screen.getByRole('heading',{name:'BM02 - Tờ trình giải ngân'})).toBeTruthy();
    expect(ribbon().getByRole('button',{name:'BM02 - Tờ trình giải ngân'}).getAttribute('aria-pressed')).toBe('true');
  });
  it('lựa chọn gồm độc lập giữa các bộ có cùng biểu mẫu',()=>{
    render(<DocumentTemplateView />);
    openFolder('Hồ sơ sửa chữa nhà');fireEvent.click(included('Hồ sơ sửa chữa nhà'));
    expect(included('Hồ sơ sửa chữa nhà').checked).toBe(false);
    expect(ribbon().getByRole('button',{name:'Giấy Cam Kết'}).hasAttribute('disabled')).toBe(true);
    openFolder('Hồ sơ giải ngân');
    expect(included('Hồ sơ giải ngân').checked).toBe(true);
    expect(ribbon().getByRole('button',{name:'Giấy Cam Kết'}).hasAttribute('disabled')).toBe(false);
  });
  it('phím mũi tên đổi bộ hồ sơ', () => {
    render(<DocumentTemplateView />);
    fireEvent.keyDown(screen.getByRole('tab', { selected: true }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true, name: 'Thẻ tín dụng' })).toBeTruthy();
  });
  it('giữ dữ liệu riêng của mỗi bộ hồ sơ khi chuyển mẫu',()=>{
    const {container}=render(<DocumentTemplateView />);
    fireEvent.change(container.querySelector('#partyA-name')!,{target:{value:'Khách giải ngân'}});
    openFolder('Hồ sơ sửa chữa nhà');pick('HĐ Thi Công Nhà Ở');
    expect(screen.queryByDisplayValue('Khách giải ngân')).toBeNull();
    openFolder('Hồ sơ giải ngân');pick('HĐ Mua Bán Hàng Hóa');
    expect(screen.getByDisplayValue('Khách giải ngân')).toBeTruthy();
  });
});
