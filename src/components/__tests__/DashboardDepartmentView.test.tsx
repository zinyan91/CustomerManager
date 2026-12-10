// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { DepartmentSummaryKpis } from '../dashboard/DepartmentSummaryKpis';
import { DepartmentOfficerDebtPanel } from '../dashboard/DepartmentOfficerDebtPanel';
import { DepartmentAlertPanels } from '../dashboard/DepartmentAlertPanels';
import { DashboardBusinessResultPanel } from '../dashboard/DashboardLeaderReports';
import type { DepartmentAlertsState } from '../../hooks/useDepartmentAlerts';
import type { BusinessResultController } from '../../hooks/useBusinessResultSheet';
import type { KqkdSheet } from '../../types/businessResult';

vi.mock('../../hooks/useReportOfficers', () => ({
  useReportOfficers: () => ({ names: { NV01: 'Nguyễn Văn A' }, codes: new Map([['001', 'NV01']]), error: '' }),
}));

afterEach(() => {
  localStorage.clear();
  cleanup();
});

const fmt = (v: number) => `${v.toLocaleString('vi-VN')} đ`;

const makeAlertsState = (overdueCount: number, upcomingCount: number): DepartmentAlertsState => {
  const rateRows = Array.from({ length: overdueCount }, (_, i) => ({
    key: `r-${i}`,
    reference: `TK-${i}`,
    customerName: `Khách ${i}`,
    customerCode: '001',
    date: '2026-12-01',
    daysLeft: -2 - i,
  }));
  const kunnRows = Array.from({ length: upcomingCount }, (_, i) => ({
    key: `k-${i}`,
    reference: `KUNN-${i}`,
    customerName: `Khách K-${i}`,
    customerCode: '001',
    date: '2026-12-15',
    daysLeft: 3 + i,
  }));
  return {
    alerts: { kunn: kunnRows, credit: [], collateral: [] },
    rate: { period: '2026-12-09', rows: rateRows },
    alertError: '',
    rateError: '',
    reload: vi.fn(),
  };
};

describe('DepartmentSummaryKpis', () => {
  it('hiển thị đủ 4 thẻ KPI với đúng màu ngữ nghĩa và click cảnh báo quá hạn', () => {
    const onOverdueClick = vi.fn();
    const { container } = render(
      <DepartmentSummaryKpis
        officerDebt={{
          rows: [],
          totals: { group1: 100, group2: 0, group3: 0, group4: 0, group5: 0, total: 100 },
        }}
        debtPeriod="2026-12-09"
        depositBalance={250}
        disbursement={{
          period: '2026-12-09',
          rows: [],
          totals: {
            openingBalance: 0,
            disbursed: 50,
            collected: 20,
            closingBalance: 30,
            disbursedLoans: 2,
            settledLoans: 1,
            customers: 2,
          },
        }}
        alertsState={makeAlertsState(2, 3)}
        formatMoney={fmt}
        onOverdueClick={onOverdueClick}
      />
    );

    expect(screen.getByText('Tổng dư nợ phòng')).toBeTruthy();
    expect(screen.getByText('Huy động')).toBeTruthy();
    expect(screen.getByText('Giải ngân trong kỳ')).toBeTruthy();
    expect(screen.getByText('Cảnh báo quá hạn')).toBeTruthy();
    expect(screen.getByText('Sắp đến hạn: 3')).toBeTruthy();
    expect(screen.getByText('20 đ').className).toContain('text-warn');

    const tones = [...container.querySelectorAll<HTMLElement>('[data-metric-tone]')].map(el => el.dataset.metricTone);
    expect(tones).toEqual(['accent', 'collateral', 'pos', 'neg']);

    fireEvent.click(screen.getByText('Cảnh báo quá hạn'));
    expect(onOverdueClick).toHaveBeenCalledTimes(1);
  });

  it('chuyển thẻ cảnh báo sang pos khi không có khoản quá hạn', () => {
    const { container } = render(
      <DepartmentSummaryKpis
        officerDebt={null}
        depositBalance={null}
        disbursement={null}
        alertsState={makeAlertsState(0, 4)}
        formatMoney={fmt}
      />
    );
    const tones = [...container.querySelectorAll<HTMLElement>('[data-metric-tone]')].map(el => el.dataset.metricTone);
    expect(tones.at(-1)).toBe('pos');
  });
});

describe('DepartmentOfficerDebtPanel', () => {
  it('tô màu nhóm 1-5 khi > 0, hiện – mờ khi === 0 và tô accent cột Tổng', () => {
    render(
      <DepartmentOfficerDebtPanel
        data={{
          rows: [
            { code: 'NV01', name: 'Nguyễn Văn A', group1: 1000, group2: 200, group3: 0, group4: 0, group5: 50, total: 1250 },
          ],
          totals: { group1: 1000, group2: 200, group3: 0, group4: 0, group5: 50, total: 1250 },
        }}
        period="2026-12-09"
        loading={false}
        error=""
        formatMoney={fmt}
      />
    );

    expect(screen.getAllByText('1.000 đ')[0].className).toContain('text-g1');
    expect(screen.getAllByText('200 đ')[0].className).toContain('text-g2');
    expect(screen.getAllByText('50 đ')[0].className).toContain('text-g5');
    expect(screen.getAllByText('1.250 đ')[0].className).toContain('text-accent');
    expect(screen.getAllByText('–')[0].className).toContain('text-ink-faint');
  });
});

describe('DepartmentAlertPanels', () => {
  it('dùng alertsData truyền vào và bật lọc quá hạn khi có focusOverdueSignal', () => {
    const alertsData = makeAlertsState(1, 2);
    render(
      <MemoryRouter>
        <DepartmentAlertPanels showReportLink alertsData={alertsData} focusOverdueSignal={1} />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /Quá hạn \(1\)/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Khách 0')).toBeTruthy();
  });
});

describe('DashboardBusinessResultPanel — đồng bộ ẩn cột với Trung tâm báo cáo', () => {
  it('ẩn cột theo cm_kqkd_hidden_columns ở cả bảng lẫn 2 biểu đồ KQKD', () => {
    localStorage.setItem('cm_kqkd_hidden_columns', JSON.stringify(['p1', 'gap1']));

    const sheet: KqkdSheet = {
      title: 'Kết quả kinh doanh',
      subtitle: 'Đơn vị: Triệu đồng',
      unitNote: 'Triệu đồng',
      columns: [
        { id: 'p1', kind: 'value', label: '01/12/2026' },
        { id: 'p2', kind: 'value', label: '09/12/2026' },
        { id: 'plan', kind: 'value', label: 'KH 2026' },
        { id: 'gap1', kind: 'gap', label: 'GAP Ẩn', plan: 'plan' },
        { id: 'gap2', kind: 'gap', label: 'GAP Hiện', plan: 'plan' },
      ],
      rows: [
        {
          id: 'onlyP1',
          label: 'Chỉ tiêu chỉ có ở p1',
          unit: 'Triệu đồng',
          cumulative: false,
          sub: false,
          values: { p1: 100, p2: null, plan: 200 },
        },
        {
          id: 'huyDong',
          label: 'Huy động vốn',
          unit: 'Triệu đồng',
          cumulative: false,
          sub: false,
          values: { p1: 500, p2: 800, plan: 1000 },
        },
      ],
    };

    const ctrl = {
      sheet,
      savedSheet: sheet,
      savedAt: '2026-12-09T10:00:00Z',
      neverSaved: false,
      loading: false,
      error: null,
      actionError: null,
      conflict: false,
      saving: false,
      dirty: false,
      canEdit: false,
      isAdmin: false,
      showHidden: false,
      setShowHidden: vi.fn(),
      reload: vi.fn(),
      edit: vi.fn(),
      save: vi.fn(),
      discard: vi.fn(),
      exportExcel: vi.fn(),
      reportValidationError: vi.fn(),
      editors: { ids: [], users: [], loading: false, error: null, load: vi.fn(), add: vi.fn(), remove: vi.fn() },
    } as unknown as BusinessResultController;

    render(
      <MemoryRouter>
        <DashboardBusinessResultPanel ctrl={ctrl} chart showReportLink />
      </MemoryRouter>
    );

    // Bảng: cột p1 và gap1 bị ẩn, p2 và gap2 vẫn hiện
    expect(screen.queryByRole('columnheader', { name: '01/12/2026' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'GAP Ẩn' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: '09/12/2026' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'GAP Hiện' })).toBeTruthy();

    // Biểu đồ GAP: chỉ còn GAP Hiện, không còn GAP Ẩn
    expect(screen.queryByText('GAP Ẩn')).toBeNull();
    expect(screen.getAllByText('GAP Hiện').length).toBeGreaterThan(0);

    // Biểu đồ cột: chỉ tiêu chỉ có số liệu ở p1 (đang ẩn) bị loại khỏi dropdown
    const metricSelect = screen.getByLabelText('Chỉ tiêu kinh doanh') as HTMLSelectElement;
    const optionLabels = [...metricSelect.options].map(o => o.textContent);
    expect(optionLabels).not.toContain('Chỉ tiêu chỉ có ở p1');
    expect(optionLabels).toContain('Huy động vốn');
  });
});
