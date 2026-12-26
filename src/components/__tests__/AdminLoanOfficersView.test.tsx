// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoanOfficer } from '../../lib/disbursementReport/officers';

const api = vi.hoisted(() => ({
  listLoanOfficersAPI: vi.fn(),
  addLoanOfficerAPI: vi.fn(),
  updateLoanOfficerAPI: vi.fn(),
  deleteLoanOfficerAPI: vi.fn(),
  fetchLoanOfficersAPI: vi.fn(),
  listUsers: vi.fn(),
}));
vi.mock('../../lib/api/loanOfficerApi', () => api);
vi.mock('../../hooks/useStaffAccounts', () => ({
  useStaffAccounts: () => ({ users: api.listUsers(), loading: false }),
}));
import { AdminLoanOfficersView } from '../views/AdminLoanOfficersView';

const AT = '2026-12-02T08:00:00Z';
const officer = (code: string, name: string): LoanOfficer => ({ code, name, updatedAt: AT });

beforeEach(() => {
  api.listUsers.mockReset().mockReturnValue([]);
  api.listLoanOfficersAPI.mockReset().mockResolvedValue([officer('005331002', 'NGUYỄN CHÍ CƯỜNG')]);
  api.addLoanOfficerAPI.mockReset().mockImplementation(async (code: string, name: string) => officer(code, name));
  api.updateLoanOfficerAPI.mockReset().mockImplementation(async (code: string, name: string, details: LoanOfficer) => ({
    ...officer(code, name), employeeCode: details.employeeCode, position: details.position,
  }));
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
    await waitFor(() => expect(api.addLoanOfficerAPI).toHaveBeenCalledWith('005247611', 'LẠI DƯƠNG CÔNG BẰNG', {
      employeeCode: null, position: null,
    }));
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
    const list = table();
    fireEvent.click(screen.getByRole('button', { name: 'Sửa cán bộ 005331002' }));
    const dialog = screen.getByRole('dialog', { name: 'Sửa cán bộ 005331002' });
    expect(list.contains(dialog)).toBe(false);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    expect(api.updateLoanOfficerAPI).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sửa cán bộ 005331002' }));
    fireEvent.change(screen.getByLabelText('Họ tên cán bộ 005331002'), { target: { value: 'NGUYỄN CHÍ CƯỜNG B' } });
    fireEvent.change(screen.getByLabelText('Sửa mã nhân sự'), { target: { value: 'HSO-00-001' } });
    const position = screen.getByLabelText('Sửa chức danh');
    expect(within(position).getByRole('option', { name: 'Nhân viên kinh doanh' })).toBeTruthy();
    fireEvent.change(position, { target: { value: 'rbo_specialist' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('NGUYỄN CHÍ CƯỜNG B')).toBeTruthy();
    expect(api.updateLoanOfficerAPI).toHaveBeenCalledWith('005331002', 'NGUYỄN CHÍ CƯỜNG B', {
      employeeCode: 'HSO-00-001', position: 'rbo_specialist',
    });
    expect(screen.getByText('Chuyên viên kinh doanh', { selector: 'td' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Xóa cán bộ 005331002' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Chưa có cán bộ nào.')).toBeTruthy();
    expect(api.deleteLoanOfficerAPI).toHaveBeenCalledWith('005331002');
  });

  it('chỉ hiện chức danh thuộc bộ phận giao dịch khi mở nhóm giao dịch', async () => {
    api.listLoanOfficersAPI.mockResolvedValueOnce([
      { ...officer('1001', 'Người phụ trách giao dịch mẫu'), position: 'controller', employeeCode: 'HSO-00-001' },
      { ...officer('1002', 'Nhân viên kinh doanh mẫu'), position: 'pfc' },
    ]);
    render(<AdminLoanOfficersView group="transactions" />);
    const list = await screen.findByRole('table', { name: 'Danh mục cán bộ quản lý' });
    expect(within(list).getByText('Người phụ trách giao dịch mẫu')).toBeTruthy();
    expect(within(list).queryByText('Nhân viên kinh doanh mẫu')).toBeNull();
    expect(within(list).getByText('HSO-00-001')).toBeTruthy();
    expect(within(list).getByText('Trưởng bộ phận DVKH')).toBeTruthy();
  });

  it('sửa vai trò, chức danh và mã nhân sự khi đã liên kết tài khoản', async () => {
    api.listUsers.mockReturnValue([{ id: 'u1', role: 'user', rboLevel: 4, employeeCode: 'MA-04' }]);
    api.listLoanOfficersAPI.mockResolvedValueOnce([
      { ...officer('1001', 'Cán bộ mẫu'), userId: 'u1', employeeCode: null },
    ]);
    render(<AdminLoanOfficersView />);
    const list = await screen.findByRole('table', { name: 'Danh mục cán bộ quản lý' });
    expect(within(list).getByText('Chuyên viên kinh doanh')).toBeTruthy();
    expect(within(list).getByText('MA-04')).toBeTruthy();
    expect(within(list).queryByText('MA-CU')).toBeNull();
    fireEvent.click(within(list).getByRole('button', { name: 'Sửa cán bộ 1001' }));
    fireEvent.change(screen.getByLabelText('Sửa mã nhân sự'), { target: { value: '008' } });
    fireEvent.change(screen.getByLabelText('Sửa vai trò'), { target: { value: 'GDV' } });
    const select = screen.getByLabelText('Sửa chức danh');
    expect(within(select).getAllByRole('option').map(option => option.textContent))
      .toEqual(['Trưởng bộ phận DVKH', 'Giao dịch viên kiêm quỹ']);
    fireEvent.change(select, { target: { value: 'teller_cashier' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(api.updateLoanOfficerAPI).toHaveBeenCalledWith('1001', 'Cán bộ mẫu',
      { employeeCode: '008', position: 'teller_cashier' }));
  });

  it('đổi từ RBO sang PFC phải chọn lại cấp và giữ lựa chọn khi liên kết tài khoản', async () => {
    api.listUsers.mockReturnValue([{ id: 'u1', role: 'user', rboLevel: 4, fullName: 'A' }]);
    render(<AdminLoanOfficersView />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa cán bộ 005331002' }));
    const role = screen.getByLabelText('Sửa vai trò');
    fireEvent.change(role, { target: { value: 'RBO' } });
    const rbo = screen.getByLabelText('Sửa cấp RBO') as HTMLSelectElement;
    expect(rbo.options).toHaveLength(7);
    expect(rbo.value).toBe('');
    fireEvent.change(rbo, { target: { value: '6' } });
    fireEvent.change(role, { target: { value: 'PFC' } });
    const pfc = screen.getByLabelText('Sửa cấp PFC') as HTMLSelectElement;
    expect(pfc.options).toHaveLength(4);
    expect(pfc.value).toBe('');
    fireEvent.change(pfc, { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Tài khoản người dùng'), { target: { value: 'u1' } });
    expect(pfc.value).toBe('2');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(api.updateLoanOfficerAPI).toHaveBeenCalledWith('005331002', 'NGUYỄN CHÍ CƯỜNG',
      { employeeCode: null, position: 'pfc', level: 2, userId: 'u1' }));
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
