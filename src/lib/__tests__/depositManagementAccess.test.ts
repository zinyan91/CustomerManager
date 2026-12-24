// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';

const admin = '00000000-0000-0000-0000-000000000004';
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
  await db.exec(`
    ALTER TABLE "Customers" ADD COLUMN "OfficerCode" text DEFAULT 'RBO1', ADD COLUMN "ManagerCif" text DEFAULT '111';
    ALTER TABLE "LoanOfficers" ADD COLUMN "Name" text DEFAULT 'Giao dịch';
    CREATE TABLE auth.users (id uuid PRIMARY KEY, deleted_at timestamptz, banned_until timestamptz);
    CREATE TABLE public."UserModules" ("UserId" uuid PRIMARY KEY, "Modules" text[], "DisabledFeatures" text[] DEFAULT '{}');
    INSERT INTO auth.users (id) VALUES ('${teller}'), ('${otherTeller}'), ('${lender}');
    INSERT INTO "UserRoles" VALUES ('${admin}', 'master_admin'), ('${lender}', 'user');
    INSERT INTO "LoanOfficers" ("Code", "UserId", "Position") VALUES ('300', '${lender}', 'rbo_staff');
    INSERT INTO "UserModules" ("UserId", "Modules") VALUES ('${otherTeller}', ARRAY['deposit']);
    CREATE SCHEMA app_team;
    INSERT INTO auth.users (id) VALUES ('${admin}');
    CREATE FUNCTION app_team.account_active() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid() AND (banned_until IS NULL OR banned_until <= now())) $$;
    CREATE FUNCTION public.is_master_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT auth.uid() = '${admin}'::uuid $$;
    CREATE FUNCTION public.can_use_workspace_feature(text) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.customer_portfolio_classification_v2(ids bigint[])
      RETURNS TABLE ("CustomerId" bigint, "HasDeposit" boolean) LANGUAGE sql AS $$
        SELECT "Id", "Id" IN (1,2) FROM public."Customers" WHERE "Id" = ANY(ids) $$;
  `);
  const migration = readFileSync('supabase/migrations/20261224140000_transfer_deposit_customer.sql', 'utf8');
  await db.exec(migration);
  await db.exec(migration);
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

it('chuyển giao riêng tiền gửi, kiểm tra quyền hai bên và giữ nguyên toàn bộ hồ sơ tín dụng', async () => {
  await db.exec('RESET ROLE; BEGIN');
  const transfer = () => db.query("SELECT public.transfer_deposit_customer(1,'100','200',$1)", [otherTeller]);
  const credit = async () => (await db.query('SELECT * FROM "Customers" ORDER BY "Id"')).rows;
  const before = await credit();
  try {
    await asUser(admin);
    expect((await db.query('SELECT "Code" FROM public.deposit_transfer_recipients() ORDER BY 1')).rows)
      .toEqual([{ Code: '100' }, { Code: '200' }]);
    await transfer();
    await asUser(teller);
    expect((await db.query('SELECT * FROM public.assigned_deposit_customers() WHERE "Id"=1')).rows).toEqual([]);
    expect((await db.query('SELECT * FROM "SavingsBooks" WHERE "CustomerId"=1')).rows).toEqual([]);
    await asUser(otherTeller);
    expect((await db.query('SELECT "Id" FROM "SavingsBooks" WHERE "CustomerId"=1')).rows).toEqual([{ Id: 10 }]);
    expect((await db.query('SELECT * FROM "LoanContracts"')).rows).toEqual([]);
    await asUser(lender);
    expect((await db.query('SELECT * FROM "LoanContracts"')).rows).toEqual([{ Id: 1, CustomerId: 1 }]);
    expect((await db.query('SELECT * FROM public.deposit_assignment_codes()')).rows).toEqual([{ CustomerId: 1, OfficerCode: '200' }]);
    await db.exec('RESET ROLE');
    expect(await credit()).toEqual(before);
    expect((await db.query('SELECT "PreviousCode","NewCode","TransferredBy" FROM app_deposits."TransferHistory"')).rows)
      .toEqual([{ PreviousCode: '100', NewCode: '200', TransferredBy: admin }]);
    await asUser(admin);
    await expect(transfer()).rejects.toThrow(/đã thay đổi/);
  } finally {
    await db.exec('ROLLBACK; RESET ROLE');
  }
});

it('chặn sai quyền, sai người nhận, chuyển trùng và khách ngoài danh mục', async () => {
  const transfer = (id: number, code: string, uid: string) =>
    db.query("SELECT public.transfer_deposit_customer($1,'100',$2,$3)", [id, code, uid]);
  await asUser(teller);
  await expect(transfer(1, '200', otherTeller)).rejects.toMatchObject({ code: '42501' });
  await asUser(admin);
  await expect(transfer(1, '300', lender)).rejects.toThrow(/không đủ điều kiện/);
  await expect(transfer(1, '200', teller)).rejects.toThrow(/không đủ điều kiện/);
  await expect(transfer(1, '100', teller)).rejects.toThrow(/đang phụ trách/);
  await expect(transfer(3, '200', otherTeller)).rejects.toThrow(/không còn/);
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(transfer(1, '200', otherTeller)).rejects.toMatchObject({ code: '42501' });
});

it('phân công lần đầu và loại tài khoản bị khóa hoặc bị tắt quyền tiền gửi', async () => {
  await db.exec('RESET ROLE; BEGIN');
  try {
    await db.exec(`DELETE FROM app_deposits."CustomerAssignments" WHERE "CustomerId" = 2;
      UPDATE auth.users SET banned_until = now() + interval '1 day' WHERE id = '${teller}';
      UPDATE "UserModules" SET "DisabledFeatures" = ARRAY['savings-pledge'] WHERE "UserId" = '${otherTeller}'`);
    await asUser(admin);
    expect((await db.query('SELECT * FROM public.deposit_transfer_recipients()')).rows).toEqual([]);
    await db.exec("RESET ROLE; UPDATE auth.users SET banned_until = NULL");
    await asUser(admin);
    await db.query("SELECT public.transfer_deposit_customer(2,NULL,'100',$1)", [teller]);
    await asUser(teller);
    expect((await db.query('SELECT "Id" FROM public.assigned_deposit_customers() ORDER BY 1')).rows)
      .toEqual([{ Id: 1 }, { Id: 2 }]);
  } finally {
    await db.exec('ROLLBACK; RESET ROLE');
  }
});

it('không cho Admin bị khóa xem hoặc chuyển phân công tiền gửi', async () => {
  await db.exec('RESET ROLE; BEGIN');
  try {
    await db.exec(`UPDATE auth.users SET banned_until = now() + interval '1 day' WHERE id = '${admin}'`);
    await asUser(admin);
    expect((await db.query('SELECT * FROM public.deposit_transfer_recipients()')).rows).toEqual([]);
    await expect(db.query("SELECT public.transfer_deposit_customer(1,'100','200',$1)", [otherTeller]))
      .rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.exec('ROLLBACK; RESET ROLE');
  }
});
