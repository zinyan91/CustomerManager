// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoanOfficer } from '../../lib/disbursementReport/officers';

const api = vi.hoisted(() => ({
  listLoanOfficersAPI: vi.fn(),
  addLoanOfficerAPI: vi.fn(),
  renameLoanOfficerAPI: vi.fn(),
  deleteLoanOfficerAPI: vi.fn(),
  fetchLoanOfficersAPI: vi.fn(),
}));
vi.mock('../../lib/api/loanOfficerApi', () => api);
import { AdminLoanOfficersView } from '../views/AdminLoanOfficersView';

const AT = '2026-12-02T08:00:00Z';
const officer = (code: string, name: string): LoanOfficer => ({ code, name, updatedAt: AT });

beforeEach(() => {
  api.listLoanOfficersAPI.mockReset().mockResolvedValue([officer('005331002', 'NGUYỄN CHÍ CƯỜNG')]);
  api.addLoanOfficerAPI.mockReset().mockImplementation(async (code: string, name: string) => officer(code, name));
  api.renameLoanOfficerAPI.mockReset().mockImplementation(async (code: string, name: string) => officer(code, name));
  api.deleteLoanOfficerAPI.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

const table = () => screen.getByRole('table', { name: 'Danh mục cán bộ quản lý' });

describe('AdminLoanOfficersView', () => {
  it('thêm cán bộ: chuẩn hóa khoảng trắng, xếp theo mã, xóa ô nhập', async () => {
    render(<AdminLoanOfficersView />);
    await screen.findByText('NGUYỄN CHÍ CƯỜNG');
    fireEvent.change(screen.getByLabelText('Mã cán bộ'), { target: { value: ' 005247611 ' } });
    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: ' LẠI  DƯƠNG CÔNG BẰNG ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    await waitFor(() => expect(api.addLoanOfficerAPI).toHaveBeenCalledWith('005247611', 'LẠI DƯƠNG CÔNG BẰNG'));
    const rows = within(table()).getAllByRole('row');
    expect(rows[1].textContent).toContain('005247611');
    expect(rows[2].textContent).toContain('005331002');
    expect((screen.getByLabelText('Mã cán bộ') as HTMLInputElement).value).toBe('');
  });

  it('mã sai khuôn hoặc trùng thì báo lỗi, không gọi máy chủ', async () => {
    render(<AdminLoanOfficersView />);
    await screen.findByText('NGUYỄN CHÍ CƯỜNG');
    fireEvent.change(screen.getByLabelText('Mã cán bộ'), { target: { value: '005 1' } });
    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    expect((await screen.findByRole('alert')).textContent).toContain('chỉ gồm chữ và số');
    fireEvent.change(screen.getByLabelText('Mã cán bộ'), { target: { value: '005331002' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    expect((await screen.findByRole('alert')).textContent).toContain('đã có');
    expect(api.addLoanOfficerAPI).not.toHaveBeenCalled();
  });

  it('sửa tên và xóa sau khi xác nhận', async () => {
    render(<AdminLoanOfficersView />);
    await screen.findByText('NGUYỄN CHÍ CƯỜNG');
    fireEvent.click(screen.getByRole('button', { name: 'Sửa tên cán bộ 005331002' }));
    fireEvent.change(screen.getByLabelText('Họ tên cán bộ 005331002'), { target: { value: 'NGUYỄN CHÍ CƯỜNG B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('NGUYỄN CHÍ CƯỜNG B')).toBeTruthy();
    expect(api.renameLoanOfficerAPI).toHaveBeenCalledWith('005331002', 'NGUYỄN CHÍ CƯỜNG B');

    fireEvent.click(screen.getByRole('button', { name: 'Xóa cán bộ 005331002' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Chưa có cán bộ nào.')).toBeTruthy();
    expect(api.deleteLoanOfficerAPI).toHaveBeenCalledWith('005331002');
  });

  it('máy chủ từ chối thì hiện lỗi, giữ nguyên danh sách', async () => {
    api.deleteLoanOfficerAPI.mockRejectedValueOnce(new Error('Chỉ quản trị mới xóa được danh mục cán bộ.'));
    render(<AdminLoanOfficersView />);
    await screen.findByText('NGUYỄN CHÍ CƯỜNG');
    fireEvent.click(screen.getByRole('button', { name: 'Xóa cán bộ 005331002' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Chỉ quản trị');
    expect(screen.getByText('NGUYỄN CHÍ CƯỜNG')).toBeTruthy();
  });
});
