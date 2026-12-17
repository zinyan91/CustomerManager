import { expect, it } from 'vitest';
import { attachKunn, type KunnLink } from '../attachKunn';
import type { LoanTrackingRow } from '../../../types/loanTracking';

const loan: LoanTrackingRow = {
  unitCode: '2002', account: '00023', customerCode: '001', customerName: 'An',
  rate: null, balance: null, convertedBalance: null, maturity: null, nextRateDate: null, nextDueDate: null,
};
const old: KunnLink = {
  Period: '2026-12-07', UnitCode: '2002', Account: '23', CustomerCode: '1',
  kunn: { Id: 7, CustomerId: 5, ContractNumber: 'GNN-7', customer: { CifKh: '01' } },
};
const other = { ...old, Period: '2026-12-09', kunn: { ...old.kunn!, Id: 8, ContractNumber: 'GNN-8' } };
const match = (...links: KunnLink[]) => attachKunn([loan], links, '2026-12-17')[0].kunn;

it('giữ liên kết CRM qua nhiều kỳ khi trùng tài khoản, đơn vị và CIF', () => {
  expect(match(old, { ...old, Period: '2026-12-10' })?.number).toBe('GNN-7');
  expect(match(old, other)).toBeUndefined();
  expect(match(old, { ...other, Period: '2026-12-17' })?.number).toBe('GNN-8');
});

it('không mượn số giấy khác khách, khác đơn vị, khác tài khoản hoặc kỳ sau', () => {
  for (const patch of [{ UnitCode: '2003' }, { Account: '12' }, { CustomerCode: '2' },
    { kunn: null }, { kunn: { ...old.kunn!, customer: { CifKh: '3' } } }, { Period: '2026-12-18' }]) {
    expect(match({ ...old, ...patch })).toBeUndefined();
  }
  expect(match(old, { ...other, Period: '2026-12-17', kunn: null })).toBeUndefined();
});
