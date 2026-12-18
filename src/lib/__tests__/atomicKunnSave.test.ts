import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { planKunnSave } from '../kunnSavePlan';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(`
    create role authenticated;
    create role anon;
    create table "Customers" ("Id" bigint primary key, "ArchivedAt" date);
    insert into "Customers" values (1, '2026-01-01');
    create table "LoanContracts" ("Id" bigint generated always as identity primary key,
      "CustomerId" bigint references "Customers", "LoanAmount" numeric, "IsSettled" boolean default false,
      "ContractNumber" text unique);
    create table "RepaymentSchedules" ("Id" bigint generated always as identity primary key,
      "ContractId" bigint references "LoanContracts", "PeriodNumber" int, "PrincipalAmount" numeric check ("PrincipalAmount" >= 0),
      "IsPaid" boolean default false);
    grant select,update,delete,insert on all tables in schema public to authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/20261218060927_atomic_kunn_save.sql','utf8'));
  await db.exec('set role authenticated');
});
afterAll(() => db.close());

const contract = { CustomerId: 1, LoanAmount: 100, ContractNumber: 'K1' };
const rows = [40,60].map((PrincipalAmount,i) => ({ PeriodNumber: i+1, PrincipalAmount }));
const save = async (plan: object) => (await db.query<{ result: {contract: typeof contract & { Id: number }, schedules: (typeof rows[number] & { Id: number })[]} }>(
  'select save_kunn_bundle($1::jsonb) as result', [JSON.stringify(plan)]
)).rows[0].result;

it('hoàn tác cả khế ước và kỳ đầu khi kỳ sau lỗi', async () => {
  await expect(save({ contract, changes: [rows[0], { ...rows[1], PrincipalAmount: -1 }] })).rejects.toMatchObject({code:'23514'});
  for (const table of ['LoanContracts','RepaymentSchedules']) {
    expect((await db.query('select * from "' + table + '"')).rows).toHaveLength(0);
  }
});

it('lưu đủ gốc, giữ ID khi sửa, chặn ghi đè kỳ vừa thu tiền', async () => {
  const initial = await save({ contract, changes: rows });
  expect(initial.schedules.reduce((sum,r) => sum + Number(r.PrincipalAmount),0)).toBe(100);
  expect((await db.query('select "ArchivedAt" from "Customers"')).rows).toEqual([{ArchivedAt:null}]);
  const plan = { contract: {...initial.contract, ContractNumber:'K2'}, previous:initial.contract,
    before:initial.schedules, changes:initial.schedules.map(r=>({...r,PrincipalAmount:50})) };
  const updated = await save(plan);
  expect(updated.schedules.map(r=>r.Id)).toEqual(initial.schedules.map(r=>r.Id));
  await db.exec('update "RepaymentSchedules" set "IsPaid"=true where "PeriodNumber"=1');
  await expect(save({...plan, previous:updated.contract, before:updated.schedules, contract:initial.contract})).rejects.toMatchObject({code:'40001'});
  expect((await db.query('select "ContractNumber" from "LoanContracts"')).rows).toEqual([{ContractNumber:'K2'}]);
  const readSchedule = async () => (await db.query<{row: unknown}>(
    'select to_jsonb(s) as row from "RepaymentSchedules" s order by "Id"',
  )).rows.map(r => r.row);
  const current = await readSchedule();
  const remove = [updated.schedules[0].Id];
  await expect(save({ previous: updated.contract, contract: updated.contract, before: current, remove }))
    .rejects.toThrow(/kỳ trả nợ đã thu/);
  expect(await readSchedule()).toEqual(current);
});

it('ghi đủ 72 kỳ từ kế hoạch giải ngân và đối chiếu tổng gốc trên PostgreSQL', async () => {
  const plan = planKunnSave({
    ...contract, ContractNumber: 'K72', LoanAmount: 1_300_000_000, MonthlyPrincipalAmount: 18_056_000,
    DisbursementDate: '2025-12-20', RepaymentStartDate: '2026-01-15',
    PrincipalRepaymentStartDate: '2026-01-15', KunnDueDate: '2031-12-20',
    KunnTenor: '72 tháng', PrincipalRepaymentMethod: 'Trả đều hàng tháng',
  }, null, [], [], false, '2025-12-20');
  const saved = await save(plan);
  const { rows: totals } = await db.query(
    'select count(*)::int as periods, sum("PrincipalAmount")::int as principal from "RepaymentSchedules" where "ContractId"=$1',
    [saved.contract.Id],
  );
  expect(totals).toEqual([{ periods: 72, principal: 1_300_000_000 }]);
  expect(Number(saved.schedules.at(-1)?.PrincipalAmount)).toBe(18_024_000);
});

it('từ chối giải ngân nếu thiếu một kỳ trong yêu cầu ghi', async () => {
  const partial = { contract: { ...contract, ContractNumber: 'K3' }, changes: rows.slice(0, 1) };
  await expect(save(partial)).rejects.toThrow(/Tổng gốc/);
  expect((await db.query(`select * from "LoanContracts" where "ContractNumber"='K3'`)).rows).toEqual([]);
});
