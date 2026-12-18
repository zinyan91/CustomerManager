import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(`
    create role authenticated;
    create role anon;
    create table "LoanContracts" ("Id" bigint primary key);
    create table "RepaymentSchedules" ("ContractId" bigint references "LoanContracts", "PrincipalAmount" numeric);
    create table holds (id bigint references "LoanContracts");
    insert into "LoanContracts" values (1),(2);
    insert into "RepaymentSchedules" values (1,40),(1,60),(2,75);
    insert into holds values (1);
    grant select,update,delete on "LoanContracts","RepaymentSchedules" to authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/20261218060820_atomic_kunn_delete.sql','utf8'));
  await db.exec('set role authenticated');
});
afterAll(() => db.close());

it('khôi phục từng kỳ nếu xóa khế ước bị chặn', async () => {
  await expect(db.query('select delete_kunn_with_schedule(1)')).rejects.toMatchObject({ code: '23503' });
  const { rows } = await db.query('select "PrincipalAmount"::int as amount from "RepaymentSchedules" where "ContractId"=1 order by 1');
  expect(rows).toEqual([{ amount: 40 }, { amount: 60 }]);
});

it('chỉ xóa khế ước được chọn cùng lịch, báo lỗi nếu không tìm thấy', async () => {
  await db.query('select delete_kunn_with_schedule(2)');
  expect((await db.query('select * from "LoanContracts" where "Id"=2')).rows).toEqual([]);
  expect((await db.query('select * from "RepaymentSchedules" where "ContractId"=2')).rows).toEqual([]);
  await expect(db.query('select delete_kunn_with_schedule(2)')).rejects.toThrow(/khế ước/);
});
