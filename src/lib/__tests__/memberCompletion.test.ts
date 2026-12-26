import { describe, expect, it } from 'vitest';
import * as xlsx from 'xlsx';
import { KPI_FEE_FIELDS, type KpiObservation, type KpiTargetsData } from '../../types/kpi';
import { calculateKpiForecast } from '../kpiForecast';
import { forecastColumns as cols } from '../kpiForecastImport';
import { readKpiExcel } from '../kpiExcel';
import { parseKpiImportRows, reconcileKpiImport } from '../kpiImport';
import { memberTargets } from '../memberTargets';
import { memberCompletion } from '../memberCompletion';

const members = [{ UserId: 'a', FullName: 'A' }];
const accounts = [{ id: 'a', role: 'user' as const, rboLevel: 1 }];
const officer = { userId: 'a', name: 'A', code: '01', updatedAt: '', position: 'pfc' as const };
const targets: KpiTargetsData = {
  periods: [{ Id: 'p', Month: '2026-11-01', TeamId: 't', Status: 'open' }],
  periodId: 'p', memberTargets: [], teamTargets: [],
  definitions: ['net_loan', 'loan_balance', 'service_fees'].map((Code, SortOrder) => ({
    Code, SortOrder, Unit: 'VND', Name: Code, Aggregation: Code === 'loan_balance' ? 'stock' : 'flow',
  })),
};
const forecast = { rank: 'RBO1', month: '2026-11', region: 'Khu vực 5', tenure: 2, cards: 0,
  customers: 5, netDeposit: 350000000, netCasa: -1000000 };
const rows: KpiObservation[] = targets.definitions.map(({ Code }, i) => ({
  BatchId: 'b', UserId: 'a', MetricCode: Code, Amount: [600000000, 70000000000, 28000000][i],
  ...(i === 2 ? { Forecast: forecast, ...Object.fromEntries(KPI_FEE_FIELDS.map((key, n) => [key, (n + 1) * 1000000])) } : {}),
}));
const inputs = {
  rank: 'RBO1' as const, region: 'Khu vực 5' as const, tenureMonths: 2,
  actuals: { netLoan: 600, managedLoan: 70000, netDeposit: 350, netCasa: -1, cards: 0, activeCustomers: 5, managedDeposit: 0 },
  fees: { beautifulNumber: 1, nonLifeInsurance: 2, lifeInsurance: 3, cancelledInsurance: 4, creditActivity: 5, fx: 6, counterAndDigital: 7 },
};
const [rbo] = memberTargets(members, accounts, []);

describe('KPI theo nhân sự', () => {
  it('đọc Excel hai sheet, đổi VND, tính đủ bảy phí, hệ số thâm niên, trần và số 0 như Dự báo KPI', async () => {
    const book = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(book, xlsx.utils.json_to_sheet(rows.map(({ MetricCode, Amount, ...row }) => ({
      ...row, Forecast: undefined, MetricCode, Amount, Basis: MetricCode === 'loan_balance' ? 'snapshot' : 'month',
    }))), 'KPI');
    const read = () => readKpiExcel({ size: 1, arrayBuffer: async () => xlsx.write(book, { type: 'array', bookType: 'xlsx' }) } as File);
    const legacy = parseKpiImportRows(await read(), targets.definitions, ['a']);
    expect(legacy.errors).toEqual([]);
    const extra = Object.fromEntries(Object.entries(forecast).map(([key, value]) => [cols[key as keyof typeof cols], value]));
    xlsx.utils.book_append_sheet(book, xlsx.utils.json_to_sheet([{ UserId: 'a', ...extra }]), 'Dự báo KPI');
    const parsed = parseKpiImportRows(await read(), targets.definitions, ['a']);
    expect(parsed.errors).toEqual([]);
    expect(reconcileKpiImport(parsed.rows, legacy.rows)[2].change).toBe('changed');
    const result = memberCompletion(rbo, targets, parsed.rows.map(row => ({ ...row, BatchId: 'b' })));
    expect(result).toEqual(calculateKpiForecast(inputs));
    expect(result?.rows.find(row => row.id === 'managedLoan')?.completion).toBe(1.3);
  });

  it.each([null, 1, 2, 3])('bỏ qua PFC cấp %s dù tài khoản có cấp RBO', level => {
    expect(memberTargets(members, accounts, [{ ...officer, level }])).toEqual([]);
  });

  it('loại vai trò ngoài RBO và giữ RBO chưa có cấp', () => {
    for (const position of ['srbo', 'controller'] as const) {
      expect(memberTargets(members, accounts, [{ ...officer, position }])).toEqual([]);
    }
    const missing = memberTargets(members, accounts, [{ ...officer, position: 'rbo_staff', useAccountLevel: false }]);
    expect(missing).toMatchObject([{ rank: null, metrics: [] }]);
    expect(memberCompletion(missing[0], targets, rows)).toBeNull();
  });

  it('từ chối sai người, đơn vị, định mức, kỳ, cấp, thiếu số hoặc thiếu phí', () => {
    for (const changes of [{ rank: 'RBO2' }, { month: '2026-12' }, { cards: undefined }, { tenure: undefined }, { region: undefined }]) {
      expect(memberCompletion(rbo, targets, [...rows.slice(0, 2), { ...rows[2], Forecast: { ...forecast, ...changes } }])).toBeNull();
    }
    expect(memberCompletion(rbo, targets, rows.map(row => ({ ...row, UserId: 'b' })))).toBeNull();
    expect(memberCompletion(rbo, targets, rows.map(row => ({ ...row, FeeFx: undefined })))).toBeNull();
    expect(memberCompletion(rbo, { ...targets, definitions: targets.definitions.map(row => ({ ...row, Unit: 'count' })) }, rows)).toBeNull();
    expect(memberCompletion(rbo, { ...targets, memberTargets: [
      { UserId: 'a', MetricCode: 'net_loan', PeriodId: 'p', Amount: 1, Version: 1 },
    ] }, rows)).toBeNull();
  });
});
