// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ModulesContext, type ModulesContextType } from '../../../context/ModulesContext';
import { MODULE_IDS, type ModuleId } from '../../../lib/modules';
import { reportPages } from '../../../lib/reportPages';
import type { AppRole } from '../../../lib/permissions';

const authState = vi.hoisted(() => ({
  role: 'user_admin' as AppRole | null,
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    session: { user: { id: 'u-1' } },
    loading: false,
    role: authState.role,
    roleLoading: false,
  }),
}));

vi.mock('../../../context/UserScopeContext', () => ({
  useUserScope: () => ({ ready: true, scopeKey: 'all', error: null, refreshUsers: vi.fn() }),
}));

vi.mock('../../../hooks/useMediaQuery', () => ({ useIsMobile: () => false }));
vi.mock('../../../hooks/useNewRoomMessages', () => ({ useNewRoomMessages: () => 0 }));
vi.mock('../../../hooks/useFelixGreeting', () => ({ useFelixGreeting: () => ({ date: 'Thứ Sáu', time: '09:00' }) }));
vi.mock('../../DashboardGreeting', () => ({ DashboardGreeting: () => <div>GREETING</div> }));
vi.mock('../../Header', () => ({ Header: () => <header>HEADER</header> }));
vi.mock('../ReportExportDialog', () => ({ ReportExportDialog: () => <div>EXPORT</div> }));
vi.mock('../ChatBell', () => ({ ChatBell: () => null }));
vi.mock('../ReportsNavigation', () => ({
  ReportsNavigation: ({ pages }: { pages: Array<{ id: string }> }) => (
    <nav data-testid="reports-nav">{pages.map(p => p.id).join(',')}</nav>
  ),
}));

vi.mock('../../views/DepartmentDashboardView', () => ({ DepartmentDashboardView: () => <div>VIEW-DASHBOARD</div> }));
vi.mock('../../views/TeamKpiView', () => ({ TeamKpiView: () => <div>VIEW-TEAM-KPI</div> }));
vi.mock('../../views/LoanProgressView', () => ({ LoanProgressView: () => <div>VIEW-LOAN-PROGRESS</div> }));
vi.mock('../../views/ReportCenterView', () => ({ ReportCenterView: () => <div>VIEW-REPORT-CENTER</div> }));
vi.mock('../ReportChat', () => ({ ReportChat: () => <div>VIEW-CHAT</div> }));
vi.mock('../../team/RboKpiReferenceTable', () => ({ RboKpiReferenceTable: () => <div>VIEW-RBO</div> }));
vi.mock('../../views/AdminKpiDataView', () => ({ AdminKpiDataView: () => <div>VIEW-KPI-DATA</div> }));
vi.mock('../../views/AdminLoanOfficersView', () => ({ AdminLoanOfficersView: () => <div>VIEW-STAFF</div> }));
vi.mock('../../admin/AdminRoutes', () => ({ AdminRoutes: () => <div>VIEW-ADMIN</div> }));
vi.mock('../../views/SettingsView', () => ({ SettingsView: () => <div>VIEW-SETTINGS</div> }));
vi.mock('../ReportsAiStudio', () => ({ ReportsAiStudio: () => <div>VIEW-STUDIO</div> }));

import { ReportsApp } from '../ReportsApp';
import { ReportsRoutes } from '../ReportsRoutes';

const modulesValue = (allowed: readonly ModuleId[], disabledFeatures: readonly string[] = []): ModulesContextType => ({
  allowed: [...allowed],
  disabledFeatures,
  ready: true,
  error: null,
  reload: () => {},
});

afterEach(() => {
  cleanup();
  authState.role = 'user_admin';
});

describe('ReportsRoutes phòng thủ sâu theo module và disabledFeatures', () => {
  it('Admin và SRBO đủ module vẫn mở bình thường các trang báo cáo', async () => {
    render(
      <ModulesContext.Provider value={modulesValue(MODULE_IDS)}>
        <MemoryRouter initialEntries={['/hub/reports']}>
          <ReportsRoutes pages={reportPages('user_admin')} />
        </MemoryRouter>
      </ModulesContext.Provider>,
    );
    expect(await screen.findByText('VIEW-REPORT-CENTER')).toBeTruthy();
  });

  it('ẩn và chặn tuyến khi bị tắt trong disabledFeatures hoặc thiếu module credit', async () => {
    render(
      <ModulesContext.Provider value={modulesValue(MODULE_IDS, ['reports'])}>
        <MemoryRouter initialEntries={['/hub/reports']}>
          <ReportsRoutes pages={reportPages('master_admin')} />
        </MemoryRouter>
      </ModulesContext.Provider>,
    );
    expect(await screen.findByText('Không tìm thấy trang này.')).toBeTruthy();
    expect(screen.queryByText('VIEW-REPORT-CENTER')).toBeNull();
    cleanup();

    render(
      <ModulesContext.Provider value={modulesValue(MODULE_IDS, ['loans'])}>
        <MemoryRouter initialEntries={['/customers/1/loans/2/schedule']}>
          <ReportsRoutes pages={reportPages('master_admin')} />
        </MemoryRouter>
      </ModulesContext.Provider>,
    );
    expect(await screen.findByText('Không tìm thấy trang này.')).toBeTruthy();
    cleanup();

    render(
      <ModulesContext.Provider value={modulesValue(['tools'])}>
        <MemoryRouter initialEntries={['/team-kpi']}>
          <ReportsRoutes pages={reportPages('user_admin')} />
        </MemoryRouter>
      </ModulesContext.Provider>,
    );
    expect(await screen.findByText('Không tìm thấy trang này.')).toBeTruthy();
    expect(screen.queryByText('VIEW-TEAM-KPI')).toBeNull();
  });
});

describe('ReportsApp với ModuleGate và lọc điều hướng', () => {
  it('SRBO với đủ module mở Trung tâm báo cáo và thấy đủ mục điều hướng', async () => {
    authState.role = 'user_admin';
    render(
      <ModulesContext.Provider value={modulesValue(MODULE_IDS)}>
        <MemoryRouter initialEntries={['/hub/reports']}>
          <ReportsApp />
        </MemoryRouter>
      </ModulesContext.Provider>,
    );
    expect(await screen.findByText('VIEW-REPORT-CENTER')).toBeTruthy();
    expect(screen.getByTestId('reports-nav').textContent).toContain('center');
  });

  it('khi disabledFeatures tắt reports thì ModuleGate chuyển hướng và ẩn mục Trung tâm báo cáo', async () => {
    authState.role = 'master_admin';
    render(
      <ModulesContext.Provider value={modulesValue(MODULE_IDS, ['reports'])}>
        <MemoryRouter initialEntries={['/hub/reports']}>
          <ReportsApp />
        </MemoryRouter>
      </ModulesContext.Provider>,
    );
    expect(await screen.findByText('VIEW-DASHBOARD')).toBeTruthy();
    expect(screen.queryByText('VIEW-REPORT-CENTER')).toBeNull();
    expect(screen.getByTestId('reports-nav').textContent).not.toContain('center');
  });
});
