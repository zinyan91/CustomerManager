// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';

const api = vi.hoisted(() => ({
  fetchCustomersStrictAPI: vi.fn(async (): Promise<{ Id: number; CifKh: string }[]> => []),
  fetchCreditContractsByCustomerAPI: vi.fn(async (_id: number) => [{ HdtdNumber: 'HD-123' }]),
}));
vi.mock('../../../../lib/api', () => api);

import { DocumentContractInput } from '../DocumentContractInput';
import { Bm01SpecificForm } from '../Bm01SpecificForm';
import { emptyCommon } from '../../registry/types';
import { defaultBm01Specific } from '../../registry/templates/bm01DeNghiGiaiNgan';

afterEach(cleanup);

it('hiện lỗi tải khách hàng và cho thử lại, phân biệt danh sách trống', async () => {
  api.fetchCustomersStrictAPI.mockRejectedValueOnce({ message: 'Không có quyền đọc danh sách' });
  render(<Bm01SpecificForm common={emptyCommon()} specific={defaultBm01Specific} patch={vi.fn()} />);
  expect((await screen.findByRole('alert')).textContent).toContain('Không có quyền đọc danh sách');
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Chọn Khách hàng/i }).hasAttribute('disabled')).toBe(false));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(api.fetchCustomersStrictAPI).toHaveBeenLastCalledWith({ includeArchived: false });
});

describe('Bm01SpecificForm — chọn CN hoặc PGD', () => {
  it('chọn PGD thì ghi branchType = PGD', () => {
    const patch = vi.fn();
    render(<Bm01SpecificForm common={emptyCommon()} specific={defaultBm01Specific} patch={patch} />);
    fireEvent.change(screen.getByLabelText('Loại đơn vị tiếp nhận'), { target: { value: 'PGD' } });
    expect(patch).toHaveBeenCalledWith({ branchType: 'PGD' });
  });

  it('mặc định PGD Nguyễn Ảnh Thủ và chỉ cho chọn CN hoặc PGD', () => {
    render(<Bm01SpecificForm common={emptyCommon()} specific={defaultBm01Specific} patch={vi.fn()} />);
    const select = screen.getByLabelText('Loại đơn vị tiếp nhận') as HTMLSelectElement;
    expect(Array.from(select.options, o => o.value)).toEqual(['CN', 'PGD']);
    expect(select.value).toBe('PGD');
    expect(screen.getByDisplayValue('Nguyễn Ảnh Thủ')).toBeTruthy();
  });

  it('hiển thị đúng giá trị đã chọn', () => {
    render(<Bm01SpecificForm common={emptyCommon()} specific={{ ...defaultBm01Specific, branchType: 'PGD' }} patch={vi.fn()} />);
    expect((screen.getByLabelText('Loại đơn vị tiếp nhận') as HTMLSelectElement).value).toBe('PGD');
  });
});

describe('Bm01SpecificForm — ô Kính gửi còn chỗ gõ tên đơn vị', () => {
  it('ô chọn CN/PGD không bị ép rộng 100%, ô tên đơn vị chiếm phần còn lại', () => {
    render(<Bm01SpecificForm common={emptyCommon()} specific={defaultBm01Specific} patch={vi.fn()} />);
    const loai = screen.getByLabelText('Loại đơn vị tiếp nhận');
    const ten = screen.getByLabelText('Tên đơn vị tiếp nhận');
    expect(loai.className.split(/\s+/)).not.toContain('w-full');
    expect(ten.className.split(/\s+/)).toContain('flex-1');
    expect(ten.className.split(/\s+/)).not.toContain('w-full');
  });
});

describe('Bm01SpecificForm — chỉ khách hàng cá nhân', () => {
  it('không còn lựa chọn Doanh nghiệp / Tổ chức và khối nhập tổ chức', () => {
    render(<Bm01SpecificForm common={emptyCommon()} specific={defaultBm01Specific} patch={vi.fn()} />);
    expect(screen.queryByText(/Doanh nghiệp \/ Tổ chức/)).toBeNull();
    expect(screen.queryByText('Loại khách hàng')).toBeNull();
    expect(screen.queryByText(/Tên tổ chức/)).toBeNull();
  });

  it('bản nháp cũ đang là tổ chức thì chuyển về cá nhân', () => {
    const patch = vi.fn();
    render(<Bm01SpecificForm common={emptyCommon()} specific={{ ...defaultBm01Specific, customerType: 'org' }} patch={patch} />);
    expect(patch).toHaveBeenCalledWith(expect.objectContaining({ customerType: 'single' }));
    expect(screen.getByText('Thông tin Cá nhân (Bên vay)')).toBeTruthy();
  });
});

describe('Bm01SpecificForm — khu vực xếp theo thứ tự văn bản', () => {
  const thuTu = (...nhan: string[]) => {
    const els = nhan.map(n => screen.getAllByText(n)[0]);
    for (let i = 1; i < els.length; i++) {
      expect(els[i - 1].compareDocumentPosition(els[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  };

  it('địa danh, ngày lập → Kính gửi → khách hàng → HĐTD → phương thức giải ngân → tài khoản thu phí', () => {
    render(<Bm01SpecificForm common={emptyCommon()} specific={defaultBm01Specific} patch={vi.fn()} />);
    thuTu('Địa danh lập văn bản', 'Ngày lập đề nghị', 'Vietbank tiếp nhận', 'Thông tin Cá nhân (Bên vay)',
      'Hợp đồng tín dụng số', 'Ngày ký HĐTD', 'Chọn phương thức giải ngân', '4. Tài khoản trích thu phí giải ngân');
  });

  it('địa danh và ngày lập cùng một hàng', () => {
    render(<Bm01SpecificForm common={emptyCommon()} specific={defaultBm01Specific} patch={vi.fn()} />);
    const hang = (n: string) => screen.getByText(n).parentElement?.parentElement;
    expect(hang('Địa danh lập văn bản')).toBe(hang('Ngày lập đề nghị'));
  });
});

it('lấy số HĐTD đúng CIF, không tự gán ngày ký', async () => {
  api.fetchCustomersStrictAPI.mockResolvedValueOnce([{ Id: 17, CifKh: '001' }, { Id: 18, CifKh: '002' }]);
  const patch = vi.fn();
  render(<Bm01SpecificForm common={emptyCommon()} specific={{ ...defaultBm01Specific, cif1: '002' }} patch={patch} />);
  const input = screen.getByLabelText('Hợp đồng tín dụng số') as HTMLInputElement;
  await waitFor(() => expect(input.list?.options.length).toBe(1));
  expect(api.fetchCreditContractsByCustomerAPI).toHaveBeenCalledWith(18);
  expect(input.list?.options[0].value).toBe('HD-123');
  fireEvent.change(input, { target: { value: 'HD-123' } });
  expect(patch).toHaveBeenCalledWith({ loanContractNo: 'HD-123' });
});

it('đánh dấu đúng nút phương thức giải ngân', () => {
  const patch = vi.fn();
  const common = emptyCommon();
  const { rerender } = render(<Bm01SpecificForm common={common} specific={defaultBm01Specific} patch={patch} />);
  expect(screen.getByRole('button', { name: 'Chuyển khoản', pressed: true }).textContent).toContain('☑');
  fireEvent.click(screen.getByRole('button', { name: 'Nhận tiền mặt', pressed: false }));
  expect(patch).toHaveBeenCalledWith({ disbursementMethod: 'cash' });
  rerender(<Bm01SpecificForm common={common} specific={{ ...defaultBm01Specific, disbursementMethod: 'cash' }} patch={patch} />);
  expect(screen.getByRole('button', { name: 'Nhận tiền mặt', pressed: true }).textContent).toContain('☑');
});

it('đổi khách không hiển thị hợp đồng trả về muộn của khách trước', async () => {
  let finish!: (rows: { HdtdNumber: string }[]) => void;
  api.fetchCreditContractsByCustomerAPI
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce([{ HdtdNumber: 'HD-02' }]);
  const field = (id: number) => <DocumentContractInput customerId={id} value="" className="" onChange={vi.fn()} />;
  const { rerender } = render(field(1));
  rerender(field(2));
  const input = screen.getByLabelText('Hợp đồng tín dụng số') as HTMLInputElement;
  await waitFor(() => expect(input.list?.options[0]?.value).toBe('HD-02'));
  await act(async () => finish([{ HdtdNumber: 'HD-01' }]));
  expect(Array.from(input.list!.options, option => option.value)).toEqual(['HD-02']);
});

it('hiện lỗi tải HĐTD và vẫn cho nhập tay', async () => {
  api.fetchCreditContractsByCustomerAPI.mockRejectedValueOnce(new Error('Lỗi tải hợp đồng'));
  const onChange = vi.fn();
  render(<DocumentContractInput customerId={1} value="" className="" onChange={onChange} />);
  expect((await screen.findByRole('alert')).textContent).toBe('Lỗi tải hợp đồng');
  fireEvent.change(screen.getByLabelText('Hợp đồng tín dụng số'), { target: { value: 'HD-01' } });
  expect(onChange).toHaveBeenCalledWith('HD-01');
});
