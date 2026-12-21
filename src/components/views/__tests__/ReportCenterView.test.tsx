// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { ReportCenterView as View } from '../ReportCenterView';
import { loadAlertSnapshot } from '../../../lib/reports/alertLoader';
import { getActiveOwnerScope, setActiveOwnerScope } from '../../../lib/ownerScopeStore';
import { gatherSheets } from '../../../lib/reports/gather';
import { downloadBytes } from '../../../lib/xlsExport';
import { read } from 'xlsx';

const ReportCenterView = () => <MemoryRouter><View /></MemoryRouter>;
vi.mock('../../../lib/reports/alertLoader',()=>({loadAlertSnapshot:vi.fn()}));
vi.mock('../../../lib/reports/gather', () => ({ gatherSheets: vi.fn() }));
vi.mock('../../../lib/xlsExport', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../lib/xlsExport')>()),
  downloadBytes: vi.fn(),
}));
vi.mock('../../../context/ModulesContext', () => ({ useOptionalModules: () => ({ ready: true, allowed: ['rates'], disabledFeatures: [] }) }));
const actor = vi.hoisted(() => ({ role: 'user' }));
vi.mock('../../../context/AuthContext',()=>({useAuth:()=>({user:{id:'u1'},role:actor.role,isAdmin:false,can:()=>true})}));
const fixture={today:'2026-10-20',customers:[],contracts:[],creditContracts:[],collaterals:[],paidPrincipalMap:{},periods:[]};
beforeEach(()=>{
  actor.role = 'user';
  vi.mocked(loadAlertSnapshot).mockReset().mockResolvedValue(fixture);
  vi.mocked(gatherSheets).mockReset();
  vi.mocked(downloadBytes).mockClear();
});
afterEach(() => {
  cleanup();
  setActiveOwnerScope({ kind: 'all' });
});

describe('ReportCenterView', () => {
  it.each(['master_admin', 'user_admin'])('%s xem cảnh báo cả phòng dù đang chọn một cán bộ', async role => {
    actor.role = role;
    const selected = { kind: 'user', userId: 'officer-1' } as const;
    setActiveOwnerScope(selected);
    const customers = [
      { Id: 1, CifKh: '001', FullName: 'Khách cán bộ A', OwnerId: 'officer-1', MaritalStatus: '' },
      { Id: 2, CifKh: '002', FullName: 'Khách cán bộ B', OwnerId: 'officer-2', MaritalStatus: '' },
    ];
    const contracts = customers.map(customer => ({
      Id: customer.Id, CustomerId: customer.Id, ContractNumber: `GN-${customer.Id}`,
      ContractType: 0, LoanAmount: 100_000_000, KunnDueDate: fixture.today, DebtGroup: customer.Id,
    }));
    vi.mocked(loadAlertSnapshot).mockImplementation(async (_today, scope = getActiveOwnerScope()) => {
      const visible = customers.filter(customer => scope.kind === 'all' ||
        (scope.kind === 'user' && customer.OwnerId === scope.userId));
      return { ...fixture, customers: visible, contracts: contracts.filter(contract =>
        visible.some(customer => customer.Id === contract.CustomerId)) };
    });

    render(<MemoryRouter initialEntries={['/hub/reports?tab=alerts&alert=kunn']}><View /></MemoryRouter>);
    expect(await screen.findByRole('cell', { name: 'Khách cán bộ A' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'Khách cán bộ B' })).toBeTruthy();
    expect(loadAlertSnapshot).toHaveBeenLastCalledWith(expect.any(String), { kind: 'all' });

    fireEvent.click(screen.getByRole('tab', { name: 'Báo cáo nợ' }));
    expect(screen.queryByRole('button', { name: 'Xuất báo cáo' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Danh mục đang vay' }));
    await waitFor(() => expect(loadAlertSnapshot).toHaveBeenLastCalledWith(expect.any(String), undefined, true));
  });

  it('mở trang với tám tab chính và đổi tab trên cùng trang', () => {
    actor.role = 'master_admin';
    function CurrentPath() { const location = useLocation(); return <span data-testid="path">{location.pathname}{location.search}</span>; }
    render(<MemoryRouter initialEntries={['/hub/reports']}>
      <CurrentPath /><View />
    </MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Trung tâm báo cáo' })).toBeTruthy();
    expect(screen.getAllByRole('tab').map(item => item.textContent)).toEqual([
      'Báo cáo nhanh kinh doanh', 'Báo cáo huy động', 'Thu nhập và chi phí', 'Báo cáo nợ', 'Danh mục đang vay', 'Thu nợ giải ngân',
      'Theo dõi khoản vay và lãi suất', 'Theo dõi đến hạn',
    ]);
    fireEvent.click(screen.getByRole('tab', { name: 'Thu nợ giải ngân' }));
    expect(screen.getByTestId('path').textContent).toBe('/hub/reports?tab=disbursement');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('mở thẳng tab theo ?tab= (dashboard trưởng team bấm Xem chi tiết)', () => {
    render(<MemoryRouter initialEntries={['/tools/reports?tab=disbursement']}><View /></MemoryRouter>);
    expect(screen.getByRole('tab',{name:'Thu nợ giải ngân'}).getAttribute('aria-selected')).toBe('true');
  });
  it('có hai nhóm ngang, bốn cảnh báo và không có sidebar báo cáo lặp', async () => {
    const {container}=render(<ReportCenterView />);
    expect(screen.getAllByRole('tab').map(item => item.textContent)).toEqual([
      'Báo cáo nhanh kinh doanh', 'Báo cáo huy động', 'Thu nhập và chi phí', 'Báo cáo nợ', 'Danh mục đang vay', 'Thu nợ giải ngân', 'Theo dõi đến hạn',
    ]);
    fireEvent.click(screen.getByRole('tab',{name:'Theo dõi đến hạn'}));
    for(const label of ['Kỳ due','KUNN đến hạn','HĐTD đến hạn','Định giá TSBĐ']) expect(screen.getByRole('button',{name:new RegExp(label)})).toBeTruthy();
    expect(container.querySelector('nav,aside')).toBeNull();
    await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    expect(screen.queryByRole('button',{name:'Xuất Excel'})).toBeNull();
    expect(screen.queryByRole('button',{name:'In / PDF'})).toBeNull();
  });
  it('mở popup từ tiêu đề rồi trở lại tab đang xem', () => {
    render(<ReportCenterView />);
    expect(screen.queryByRole('button', { name: 'Xuất báo cáo' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Danh mục đang vay' }));
    const header = screen.getByRole('heading', { name: 'Trung tâm báo cáo' }).closest('header')!;
    fireEvent.click(within(header).getByRole('button', { name: 'Xuất báo cáo' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Xuất báo cáo' }));
    expect(dialog.getAllByRole('radio')).toHaveLength(3);
    const reportChoice = dialog.getByLabelText('Báo cáo cần xuất');
    fireEvent.change(reportChoice, { target: { value: 'kqkd' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Biểu đồ' }));
    expect(dialog.getByLabelText('Biến động theo')).toBeTruthy();
    expect(dialog.queryByRole('radio', { name: 'Excel' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Thẻ' }));
    expect(dialog.queryByLabelText('Biến động theo')).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Bảng' }));
    expect(dialog.getByRole('radio', { name: 'Excel' })).toBeTruthy();
    fireEvent.change(reportChoice, { target: { value: 'thu-chi' } });
    expect(dialog.queryByRole('button', { name: 'Thẻ' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Biểu đồ' }));
    expect(dialog.getAllByRole('radio')).toHaveLength(2);
    expect(dialog.queryByRole('table')).toBeNull();
    fireEvent.change(dialog.getByLabelText('Báo cáo cần xuất'), { target: { value: 'rates' } });
    fireEvent.click(dialog.getByLabelText('Kèm COF (nội bộ)'));
    fireEvent.change(dialog.getByLabelText('Loại lãi suất'), { target: { value: 'huy_dong' } });
    expect((dialog.getByLabelText('Kèm VOF (nội bộ)') as HTMLInputElement).checked).toBe(false);
    fireEvent.click(dialog.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Danh mục đang vay' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Danh mục đang vay' })).toBeTruthy();
  });
  it('giữ liên kết xuất cũ và xuất đúng một báo cáo được chọn', async () => {
    vi.mocked(gatherSheets).mockImplementation(async defs => ({
      sheets: defs.map(def => ({ name: def.sheetName, rows: [[{ value: def.name }]] })),
      failed: [],
      errors: [],
    }));
    render(<MemoryRouter initialEntries={['/hub/reports?tab=summary']}><View /></MemoryRouter>);
    const dialog = within(screen.getByRole('dialog', { name: 'Xuất báo cáo' }));
    fireEvent.change(dialog.getByLabelText('Báo cáo cần xuất'), { target: { value: 'kunn' } });
    fireEvent.change(dialog.getByRole('combobox', { name: 'Kỳ hạn' }), { target: { value: 'due' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Xuất báo cáo' }));
    await waitFor(() => expect(downloadBytes).toHaveBeenCalledTimes(1));
    const [defs, filter] = vi.mocked(gatherSheets).mock.calls[0];
    expect(defs.map(def => def.id)).toEqual(['kunn']);
    expect(filter).toBe('due');
    const [bytes, filename] = vi.mocked(downloadBytes).mock.calls[0];
    expect(read(bytes, { type: 'array' }).SheetNames).toEqual(['KUNN']);
    expect(filename).toMatch(/\.xlsx$/);
    fireEvent.click(dialog.getByRole('button', { name: 'Đóng' }));
    expect(screen.getByRole('tab', { name: 'Báo cáo nợ' }).getAttribute('aria-selected')).toBe('true');
  });
  it('tab Danh mục đang vay có bảng cố định ba cột đầu, lọc nhóm nợ và các sheet; lọc nhóm thì ẩn Huy động', async () => {
    render(<ReportCenterView />);
    fireEvent.click(screen.getByRole('tab',{name:'Danh mục đang vay'}));
    const sheets = await screen.findByRole('tablist',{name:'Sheet'});
    expect(sheets.textContent).toContain('Huy động');
    const headers = screen.getAllByRole('columnheader');
    expect(headers.slice(0,4).map(h=>h.textContent)).toEqual(['STT','Mã CIF KH','Họ tên KH','Nhóm nợ']);
    expect(headers.slice(0,3).every(h=>(h as HTMLElement).style.position==='sticky')).toBe(true);
    expect((headers[3] as HTMLElement).style.position).toBe('');
    expect(screen.getByText('Không có khoản nào phù hợp bộ lọc.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Nhóm 2–5'}));
    expect(screen.getByRole('button',{name:'Nhóm 2–5'}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('tablist',{name:'Sheet'}).textContent).not.toContain('Huy động');
  });
  it('lỗi nạp hiện nguyên văn và không lẫn với trạng thái rỗng',async()=>{
    vi.mocked(loadAlertSnapshot).mockRejectedValueOnce(new Error('Không nạp được lịch trả nợ: permission denied'));
    render(<ReportCenterView />);
    fireEvent.click(screen.getByRole('tab',{name:'Theo dõi đến hạn'}));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent','Không nạp được lịch trả nợ: permission denied');
    expect(screen.queryByText('Không có hồ sơ phù hợp bộ lọc.')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Làm mới'}));
    await waitFor(()=>expect(screen.queryByRole('alert')).toBeNull());
  });
});
