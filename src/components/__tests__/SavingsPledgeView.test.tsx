// @vitest-environment jsdom
import { MemoryRouter } from 'react-router';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { SAMPLE } from '../../lib/__tests__/fixtures/savingsPledgeSample';
import * as XLSX from 'xlsx';

const m = vi.hoisted(() => ({ customerId: 1 as number | null, books: vi.fn(), loans: vi.fn(), record: vi.fn(), deposits: vi.fn(), assigned: vi.fn(), depositOnly: false }));
const download = vi.hoisted(() => vi.fn());
vi.mock('../../lib/xlsExport', () => ({ downloadBytes: download }));
vi.mock('../../lib/api/loanOfficerApi', () => ({ fetchLoanOfficersAPI: async () => ({ 123: 'Cán bộ A', 456: 'Cán bộ B' }) }));

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([[1, { HasDeposit: true }]]),
}));
vi.mock('../../lib/api/depositReportAccountsApi', () => ({ fetchDepositReportAccounts: m.deposits }));
vi.mock('../../lib/api/depositManagementApi', () => ({ fetchAssignedDepositCustomers: m.assigned }));
vi.mock('../../context/ModulesContext', () => ({
  useOptionalModules: () => m.depositOnly ? { allowed: ['deposit'] } : undefined,
}));

vi.mock('../../hooks/useSelectedCustomerId', () => ({
  useSelectedCustomerId: () => m.customerId,
  useCustomerNavigate: () => vi.fn(),
}));
vi.mock('../../hooks/useCurrentDate', () => ({ useCurrentDate: () => '2026-10-27' }));
vi.mock('../../lib/api', () => ({
  fetchCustomersAPI: async () => [
    { Id: 1, FullName: 'Trần Thị Minh Hạnh', CifKh: '001234567', ManagerCif: '000000123', OfficerCode: '456' },
    { Id: 2, FullName: 'Khách chỉ vay', CifKh: '2003456789', ManagerCif: '456' },
  ],
  fetchSavingsBooksByCustomerAPI: m.books,
  fetchAllSavingsBooksAPI: m.books,
  fetchPledgeLoanBundleByCustomerAPI: m.loans,
  saveSavingsBookAPI: vi.fn(),
  savePledgeLoanAPI: vi.fn(),
  recordPledgeRepaymentAPI: m.record,
}));

import { SavingsPledgeView } from '../views/SavingsPledgeView';

afterEach(cleanup);

beforeEach(() => {
  m.customerId = 1;
  m.depositOnly = false;
  download.mockClear();
  m.books.mockReset().mockResolvedValue(SAMPLE.books);
  m.loans.mockReset().mockResolvedValue({ loans: SAMPLE.loans, links: SAMPLE.links, repayments: [] });
  m.record.mockReset().mockResolvedValue(1);
  m.deposits.mockReset().mockResolvedValue(null);
  m.assigned.mockReset().mockResolvedValue([]);
});

it('mở tiền gửi được giao và ẩn thao tác tạo khoản vay cầm cố', async () => {
  m.customerId = 3;
  m.depositOnly = true;
  m.assigned.mockResolvedValue([{ Id: 3, CifKh: '333', FullName: 'Khách được giao', ManagerCif: '123' }]);
  m.books.mockResolvedValue([]);
  m.loans.mockResolvedValue({ loans: [], links: [], repayments: [] });
  m.deposits.mockResolvedValue({ period: '2026-10-26', accounts: [
    { CustomerId: 3, Account: 'TG333', CoreAccount: 'TG333', BalanceVnd: 500 },
    { CustomerId: 2, Account: 'TG222', CoreAccount: 'TG222', BalanceVnd: 500 },
  ] });
  render(<MemoryRouter><SavingsPledgeView /></MemoryRouter>);
  expect(await screen.findByText('TG333')).toBeTruthy();
  expect(screen.queryByText('TG222')).toBeNull();
  expect(screen.getByRole('button', { name: 'Thêm sổ tiết kiệm' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tạo khoản vay cầm cố' })).toBeNull();
  expect(screen.queryByRole('tab', { name: /Khoản vay cầm cố/ })).toBeNull();
  expect(screen.getByRole('combobox', { name: 'KH tiền gửi' })).toBeTruthy();
  expect(m.loans).not.toHaveBeenCalled();
});

async function renderLoaded() {
  render(<MemoryRouter><SavingsPledgeView /></MemoryRouter>);
  await screen.findByRole('row', { name: /^STK-0123-001/ });
}

describe('SavingsPledgeView', () => {
  it('mở thẳng khoản vay cầm cố từ danh sách KH', async () => {
    render(<MemoryRouter initialEntries={['/pledges/1']}><SavingsPledgeView /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Khoản vay cầm cố (2)' }).getAttribute('aria-selected')).toBe('true'));
  });

  it('hiển thị sổ tiết kiệm và FIXDEP toàn danh mục trước khi chọn khách', async () => {
    m.customerId = null;
    m.deposits.mockResolvedValue({
      period: '2026-12-06',
      accounts: [{ CustomerId: 1, Account: '00123', CoreAccount: '00456', BalanceVnd: 100_000_000,
        InterestPercent: 5.5, OpenDate: '2026-06-06', MaturityDate: '2026-12-06' },
        { CustomerId: 2, Account: '00099', CoreAccount: '00099', BalanceVnd: 200_000_000,
          InterestPercent: 5, OpenDate: '2026-06-06', MaturityDate: '2026-12-06' }],
    });
    render(<MemoryRouter><SavingsPledgeView /></MemoryRouter>);
    const table = await screen.findByRole('table', { name: 'Sổ tiết kiệm' });
    expect(within(table).getByText('00123')).toBeTruthy();
    expect(within(table).getByText('TCBS 00456')).toBeTruthy();
    expect(within(table).getByText('100.000.000')).toBeTruthy();
    expect(within(table).getByText('00099')).toBeTruthy();
    expect(within(table).getByRole('button', { name: 'STK-0123-001' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /FIXDEP/ })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'KH tiền gửi' })).toBeNull();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    const customerPicker = screen.getByRole('combobox', { name: 'KH tiền gửi' });
    expect(within(customerPicker).getByRole('option', { name: /Trần Thị Minh Hạnh/ })).toBeTruthy();
    expect(within(customerPicker).queryByRole('option', { name: /Khách chỉ vay/ })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Hiện tất cả KH' })).toBeNull();
  });
  it('hai tab co so dem', async () => {
    await renderLoaded();
    expect(screen.getByRole('tab', { name: 'Sổ tiết kiệm (3)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Khoản vay cầm cố (2)' })).toBeTruthy();
  });

  it('tìm theo tên, CIF, số TCBS và xuất mọi dòng của cán bộ đã chọn', async () => {
    m.customerId = null;
    m.books.mockResolvedValue([]);
    const reportRow = { CustomerId: 1, Account: '', CoreAccount: '', BalanceVnd: 200,
      InterestPercent: 5.5, OpenDate: '2026-11-06', MaturityDate: '2027-01-06' };
    m.deposits.mockResolvedValue({ period: '2026-12-06', accounts: [
      ...Array.from({ length: 51 }, (_, i) => ({ ...reportRow, Account: `000000001${String(i).padStart(3, '0')}`, CoreAccount: `000091${i}` })),
      { ...reportRow, CustomerId: 2, Account: '000000000001', CoreAccount: '000000000001' },
    ] });
    render(<MemoryRouter><SavingsPledgeView /></MemoryRouter>);
    const search = await screen.findByRole('searchbox', { name: 'Tìm tên KH, CIF hoặc số tài khoản' });
    const manager = screen.getByRole('combobox', { name: 'Cán bộ quản lý' });
    await screen.findByRole('option', { name: /Cán bộ A.*51/ });
    fireEvent.change(search, { target: { value: 'tran thi minh hanh' } });
    expect(screen.queryByText('000000000001')).toBeNull();
    fireEvent.change(search, { target: { value: '1234567' } });
    expect(screen.getByText('1–50 / 51')).toBeTruthy();
    fireEvent.change(search, { target: { value: '00009150' } });
    expect(screen.getByText('000000001050')).toBeTruthy();
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.change(manager, { target: { value: '123' } });
    expect(screen.queryByText('000000000001')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    expect(download).toHaveBeenCalledOnce();
    const [bytes, filename] = download.mock.calls[0];
    expect(filename).toBe('So-tiet-kiem-2026-12-06.xlsx');
    const workbook = XLSX.read(bytes, { type: 'array' });
    const detail = workbook.Sheets['Sổ tiết kiệm'];
    expect(detail.A2).toMatchObject({ t: 's', v: '000000001000' });
    expect(detail.C2).toMatchObject({ t: 's', v: '001234567' });
    expect(detail.A52).toMatchObject({ t: 's', v: '000000001050' });
    expect(detail.I2.v).toBe(0.055);
    expect(detail.J53.v).toBe(10_200);
    expect(workbook.Sheets['Theo cán bộ'].C2.v).toBe(51);
  });

  it('dùng cùng các mốc đáo hạn trong bảng và Excel, bỏ màu sổ đã tất toán', async () => {
    m.customerId = null;
    const dates = ['2026-11-26', '2026-11-11', '2026-11-01', '2026-10-27', '2026-10-26', '2026-11-27'];
    m.books.mockResolvedValue([{ ...SAMPLE.books[0], BookNumber: 'DA-DONG', IsClosed: true, MaturityDate: dates[3] }]);
    m.deposits.mockResolvedValue({ period: '2026-10-27', accounts: dates.map((MaturityDate, index) => ({
      CustomerId: 1, Account: `MOC-${index}`, CoreAccount: `MOC-${index}`, BalanceVnd: 200,
      InterestPercent: 5.5, OpenDate: '2026-09-01', MaturityDate,
    })) });
    render(<MemoryRouter><SavingsPledgeView /></MemoryRouter>);
    const table = await screen.findByRole('table', { name: 'Sổ tiết kiệm' });
    const fillClasses = ['bg-accent-soft', 'bg-warn-soft', 'bg-warn', 'bg-neg-soft', 'bg-neg-soft', ''];
    dates.forEach((_, index) => {
      const cell = within(table).getByRole('row', { name: new RegExp(`^MOC-${index}`) }).querySelectorAll('td')[4];
      expect([...cell.classList].find(token => token.startsWith('bg-')) ?? '').toBe(fillClasses[index]);
    });
    const closed = within(table).getByRole('row', { name: /^DA-DONG/ }).querySelectorAll('td')[4];
    expect(closed.textContent).toBe('27/10/2026');
    expect(closed.className).not.toContain('bg-neg-soft');
    const exportButton = screen.getByRole('button', { name: 'Xuất Excel' }) as HTMLButtonElement;
    await waitFor(() => expect(exportButton.disabled).toBe(false));
    fireEvent.click(exportButton);
    const workbook = XLSX.read(download.mock.calls[0][0], { type: 'array', cellStyles: true });
    const detail = workbook.Sheets['Sổ tiết kiệm'];
    expect(dates.map((_, index) => detail[`H${index + 2}`].s.fgColor?.rgb)).toEqual(
      ['DBEAFE', 'FEF3C7', 'FED7AA', 'FECACA', 'FECACA', undefined],
    );
    expect(detail.H8.s.fgColor).toBeUndefined();
  });

  it('bam dong thi khung chi tiet doi theo', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'STK-0123-002' }));
    expect(screen.getByRole('complementary', { name: 'Chi tiết sổ STK-0123-002' })).toBeTruthy();
  });

  it('bam so so trong chi tiet khoan vay thi chuyen tab va chon dung so', async () => {
    await renderLoaded();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    fireEvent.click(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    fireEvent.click(await screen.findByRole('row', { name: /^CC-2026-0907/ }));
    const detail = screen.getByRole('complementary', { name: 'Chi tiết khoản vay CC-2026-0907' });
    fireEvent.click(within(detail).getByRole('button', { name: 'STK-0123-002' }));
    await waitFor(() => expect(screen.getByRole('complementary', { name: 'Chi tiết sổ STK-0123-002' })).toBeTruthy());
  });

  it('hop thoai tra no hien loi va khoa nut ghi nhan', async () => {
    await renderLoaded();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    fireEvent.click(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    const detail = await screen.findByRole('complementary', { name: 'Chi tiết khoản vay CC-2026-0418' });
    fireEvent.click(within(detail).getByRole('button', { name: 'Trả nợ' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('alert')).toBeNull();
    expect((within(dialog).getByRole('button', { name: 'Ghi nhận trả nợ' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText('Gốc trả'), { target: { value: '500.000.000' } });
    expect(within(dialog).getByRole('alert').textContent).toBe('Gốc trả trước một phần phải lớn hơn 0 và nhỏ hơn dư nợ 400.000.000.');
    expect(within(dialog).getByRole('heading').className).not.toMatch(/text-sm|font-semibold/);
  });

  it('khung chi tiet: chu dung font app, chi so dung mono', async () => {
    await renderLoaded();
    const detail = screen.getByRole('complementary', { name: 'Chi tiết sổ STK-0123-001' });
    const dd = (label: string) => within(detail).getByText(label).nextElementSibling as HTMLElement;
    expect(dd('Loại tiền gửi').className).not.toContain('font-mono');
    expect(dd('Lãnh lãi').className).not.toContain('font-mono');
    expect(dd('Số tiền gửi').className).toContain('font-mono');
  });

  it('hiện các cột ngày mở, đáo hạn, lãi suất và số tiền VNĐ', async () => {
    await renderLoaded();
    expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toEqual([
      'Số sổ / Số tài khoản', 'CIF KH', 'Khách hàng', 'Cán bộ quản lý', 'Ngày mở', 'Ngày đáo hạn', 'Lãi suất', 'Số tiền (VNĐ)',
    ]);
  });

  it('bang khoan vay co cot thoi han, ngay giai ngan, ngay den han rieng', async () => {
    await renderLoaded();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    fireEvent.click(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    await screen.findByRole('row', { name: /^CC-2026-0418/ });
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Số HĐ cầm cố', 'Dư nợ gốc', 'Lãi suất', 'Thời hạn', 'Ngày giải ngân', 'Ngày đến hạn', 'Lãi đến hôm nay', 'Trạng thái',
    ]);
  });

  it('tieu de form sua giu so goc khi dang go', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'Sửa thông tin sổ' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Số sổ/, { selector: 'input' }), { target: { value: 'STK-MOI' } });
    expect(within(dialog).getByRole('heading').textContent).toBe('Sửa sổ STK-0123-001');
  });

  it('loi tai hien nguyen thong diep, khac trang thai rong', async () => {
    m.books.mockRejectedValue(new Error('relation "SavingsBooks" does not exist'));
    render(<MemoryRouter><SavingsPledgeView /></MemoryRouter>);
    expect((await screen.findByRole('alert')).textContent).toContain('relation "SavingsBooks" does not exist');
    expect(screen.queryByText('Chưa có sổ tiết kiệm.')).toBeNull();
  });

  it('o ngay trong form so cung kieu dang voi cac o nhap khac', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'Sửa thông tin sổ' }));
    const dialog = await screen.findByRole('dialog');
    const date = within(dialog).getByLabelText('Ngày gửi', { selector: 'input' }) as HTMLInputElement;
    const number = within(dialog).getByLabelText(/Số sổ/, { selector: 'input' }) as HTMLInputElement;
    const base = (c: string) => c.split(/\s+/).filter((x) => x.startsWith('rounded-') || x.startsWith('border') || x === 'px-3' || x === 'py-2' || x === 'text-xs').sort();
    expect(base(date.className)).toEqual(base(number.className));
  });

  it('form khoan vay: mot so thi khong hoi phan goc bao dam, nhieu so moi hoi', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'Vay cầm cố trên sổ này' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryAllByLabelText(/Phần gốc vay bảo đảm/)).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Thêm sổ' }));
    expect(within(dialog).getAllByLabelText(/Phần gốc vay bảo đảm/)).toHaveLength(2);
  });

  it('trang thai rong', async () => {
    m.books.mockResolvedValue([]);
    m.loans.mockResolvedValue({ loans: [], links: [], repayments: [] });
    render(<MemoryRouter><SavingsPledgeView /></MemoryRouter>);
    expect(await screen.findByText('Chưa có sổ tiết kiệm.')).toBeTruthy();
  });
});
