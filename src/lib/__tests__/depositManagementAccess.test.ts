// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';

const lender = '00000000-0000-0000-0000-000000000001';
const teller = '00000000-0000-0000-0000-000000000002';
const otherTeller = '00000000-0000-0000-0000-000000000003';
let db: PGlite;

async function asUser(id: string) {
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [id]);
  await db.exec('SET ROLE authenticated');
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE FUNCTION public.has_module(text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
    CREATE TABLE "Customers" ("Id" bigint PRIMARY KEY, "CifKh" text, "FullName" text, "OwnerId" uuid, "ArchivedAt" timestamptz, "NationalId" text);
    CREATE TABLE "LoanOfficers" ("Code" text PRIMARY KEY, "Position" text, "UserId" uuid);
    CREATE TABLE "UserRoles" ("UserId" uuid PRIMARY KEY, "Role" text);
    CREATE TABLE "SavingsBooks" ("Id" bigint PRIMARY KEY, "CustomerId" bigint, "BookNumber" text,
      "IsClosed" boolean DEFAULT false, "ClosedDate" date, "ClosingInterest" numeric,
      "MovedFromCollateralId" bigint, "Amount" numeric, "Note" text);
    CREATE TABLE "CustomerDepositReportAccounts" ("CustomerId" bigint, "Account" text);
    CREATE TABLE "LoanContracts" ("Id" bigint, "CustomerId" bigint);
    CREATE TABLE "PledgeLoanSavingsBooks" ("SavingsBookId" bigint, "ReleasedDate" date);
    CREATE FUNCTION public.can_access_customer(cid bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT EXISTS (SELECT 1 FROM public."Customers" WHERE "Id" = cid AND "OwnerId" = auth.uid()) $$;
    ALTER TABLE "Customers" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "SavingsBooks" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "CustomerDepositReportAccounts" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "LoanContracts" ENABLE ROW LEVEL SECURITY;
    CREATE POLICY own_customers ON "Customers" FOR SELECT TO authenticated USING ("OwnerId" = auth.uid());
    CREATE POLICY own_books ON "SavingsBooks" FOR ALL TO authenticated USING (public.can_access_customer("CustomerId"));
    CREATE POLICY own_loans ON "LoanContracts" FOR ALL TO authenticated USING (public.can_access_customer("CustomerId"));
    GRANT SELECT ON "Customers", "CustomerDepositReportAccounts", "LoanContracts" TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "SavingsBooks" TO authenticated;
    INSERT INTO "Customers" VALUES (1, '123', 'Khách mẫu A', '${lender}', NULL, 'private'), (2, '345', 'Khách mẫu B', NULL, NULL, 'private'),
      (3, '567', 'Khách mẫu C', '${teller}', NULL, 'private');
    INSERT INTO "LoanOfficers" VALUES ('100', 'teller_cashier', '${teller}'), ('200', 'controller', '${otherTeller}');
    INSERT INTO "UserRoles" VALUES ('${teller}', 'user'), ('${otherTeller}', 'user');
    INSERT INTO "SavingsBooks" ("Id", "CustomerId", "BookNumber", "Amount") VALUES (10, 1, 'SB1', 100), (20, 2, 'SB2', 100), (30, 3, 'SB3', 100);
    INSERT INTO "CustomerDepositReportAccounts" VALUES (1, 'D1'), (2, 'D2');
    INSERT INTO "LoanContracts" VALUES (1, 1);
  `);
  await db.exec(readFileSync('supabase/migrations/20261208100254_separate_deposit_management_access.sql', 'utf8'));
  await db.exec(`INSERT INTO app_deposits."CustomerAssignments" ("CustomerId", "OfficerCode") VALUES (1, '100'), (2, '200');`);
}, 30_000);

afterAll(async () => { await db?.close(); });

it('bàn giao tiền gửi theo nhân sự mà không cấp quyền hồ sơ và khoản vay', async () => {
  await asUser(teller);
  expect((await db.query('SELECT * FROM public.assigned_deposit_customers()')).rows)
    .toEqual([{ Id: 1, CifKh: '123', FullName: 'Khách mẫu A', ManagerCif: '100' }]);
  expect((await db.query('SELECT "Account" FROM "CustomerDepositReportAccounts"')).rows).toEqual([{ Account: 'D1' }]);
  expect((await db.query('SELECT "Id" FROM "SavingsBooks" ORDER BY "Id"')).rows).toEqual([{ Id: 10 }, { Id: 30 }]);
  expect((await db.query('SELECT "Id" FROM "Customers"')).rows).toEqual([{ Id: 3 }]);
  expect((await db.query('SELECT * FROM "LoanContracts"')).rows).toEqual([]);

  await asUser(lender);
  expect((await db.query('SELECT "Id" FROM "LoanContracts"')).rows).toEqual([{ Id: 1 }]);
});

it('cho ghi nghiệp vụ sổ được giao và chặn tất toán, chuyển sổ hoặc xóa', async () => {
  await asUser(teller);
  expect((await db.query(`UPDATE "SavingsBooks" SET "Note" = 'Cập nhật' WHERE "Id"=10 RETURNING "Note"`)).rows)
    .toEqual([{ Note: 'Cập nhật' }]);
  expect((await db.query(`UPDATE "SavingsBooks" SET "Note" = 'Ngoài danh mục' WHERE "Id"=20 RETURNING "Id"`)).rows).toEqual([]);
  await expect(db.exec(`UPDATE "SavingsBooks" SET "IsClosed"=true WHERE "Id"=10`)).rejects.toMatchObject({ code: '42501' });
  await expect(db.exec(`UPDATE "SavingsBooks" SET "CustomerId"=2 WHERE "Id"=10`)).rejects.toMatchObject({ code: '42501' });
  await expect(db.exec(`UPDATE "SavingsBooks" SET "CustomerId"=1 WHERE "Id"=30`)).rejects.toMatchObject({ code: '42501' });
  expect((await db.query(`DELETE FROM "SavingsBooks" WHERE "Id"=10 RETURNING "Id"`)).rows).toEqual([]);
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(db.query('SELECT * FROM public.assigned_deposit_customers()')).rejects.toMatchObject({ code: '42501' });
});
