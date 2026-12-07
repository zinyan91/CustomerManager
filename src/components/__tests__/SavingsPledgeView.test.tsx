// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { SAMPLE } from '../../lib/__tests__/fixtures/savingsPledgeSample';

const m = vi.hoisted(() => ({ customerId: 1 as number | null, books: vi.fn(), loans: vi.fn(), record: vi.fn(), deposits: vi.fn() }));

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([[1, { HasDeposit: true }]]),
}));
vi.mock('../../lib/api/depositReportAccountsApi', () => ({ fetchDepositReportAccounts: m.deposits }));

vi.mock('../../hooks/useSelectedCustomerId', () => ({
  useSelectedCustomerId: () => m.customerId,
  useCustomerNavigate: () => vi.fn(),
}));
vi.mock('../../hooks/useCurrentDate', () => ({ useCurrentDate: () => '2026-10-27' }));
vi.mock('../../lib/api', () => ({
  fetchCustomersAPI: async () => [
    { Id: 1, FullName: 'Trần Thị Minh Hạnh', CifKh: '1002345678' },
    { Id: 2, FullName: 'Khách chỉ vay', CifKh: '2003456789' },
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
  m.books.mockReset().mockResolvedValue(SAMPLE.books);
  m.loans.mockReset().mockResolvedValue({ loans: SAMPLE.loans, links: SAMPLE.links, repayments: [] });
  m.record.mockReset().mockResolvedValue(1);
  m.deposits.mockReset().mockResolvedValue(null);
});

async function renderLoaded() {
  render(<SavingsPledgeView />);
  await screen.findByRole('row', { name: /^STK-0123-001/ });
}

describe('SavingsPledgeView', () => {
  it('hiển thị sổ tiết kiệm và FIXDEP toàn danh mục trước khi chọn khách', async () => {
    m.customerId = null;
    m.deposits.mockResolvedValue({
      period: '2026-12-06',
      accounts: [{ CustomerId: 1, Account: '00123', CoreAccount: '00456', BalanceVnd: 100_000_000,
        InterestPercent: 5.5, OpenDate: '2026-06-06', MaturityDate: '2026-12-06' },
        { CustomerId: 2, Account: '00099', CoreAccount: '00099', BalanceVnd: 200_000_000,
          InterestPercent: 5, OpenDate: '2026-06-06', MaturityDate: '2026-12-06' }],
    });
    render(<SavingsPledgeView />);
    const table = await screen.findByRole('table', { name: 'Sổ tiết kiệm' });
    expect(within(table).getByText('00123')).toBeTruthy();
    expect(within(table).getByText('TCBS 00456')).toBeTruthy();
    expect(within(table).getByText('100.000.000')).toBeTruthy();
    expect(within(table).getByText('00099')).toBeTruthy();
    expect(within(table).getByRole('button', { name: 'STK-0123-001' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /FIXDEP/ })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'KH tiền gửi' })).toBeNull();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Khoản vay cầm cố/ }));
    expect(screen.queryByRole('option', { name: /Khách chỉ vay/ })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hiện tất cả KH' }));
    expect(screen.getByRole('option', { name: /Khách chỉ vay/ })).toBeTruthy();
  });
  it('hai tab co so dem', async () => {
    await renderLoaded();
    expect(screen.getByRole('tab', { name: 'Sổ tiết kiệm (3)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Khoản vay cầm cố (2)' })).toBeTruthy();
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
      'Số sổ / Số tài khoản', 'Khách hàng', 'Ngày mở', 'Ngày đáo hạn', 'Lãi suất', 'Số tiền (VNĐ)',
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
    render(<SavingsPledgeView />);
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
    render(<SavingsPledgeView />);
    expect(await screen.findByText('Chưa có sổ tiết kiệm.')).toBeTruthy();
  });
});
