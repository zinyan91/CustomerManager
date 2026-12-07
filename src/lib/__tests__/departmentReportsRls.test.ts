// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ids = {
  admin: '00000000-0000-0000-0000-000000000001',
  srbo: '00000000-0000-0000-0000-000000000002',
  rbo: '00000000-0000-0000-0000-000000000003',
  unassigned: '00000000-0000-0000-0000-000000000004',
};
let db: PGlite;

async function asRole(account: keyof typeof ids) {
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [ids[account]]);
  await db.exec('SET ROLE authenticated');
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
    CREATE TABLE public."UserRoles" ("UserId" uuid PRIMARY KEY REFERENCES auth.users, "Role" text NOT NULL);
    CREATE TABLE public."UserModules" ("UserId" uuid PRIMARY KEY, "Modules" text[]);
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
    CREATE FUNCTION public.has_module(m text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
    CREATE FUNCTION public.can_access_contract(contract_id bigint) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
    CREATE TABLE public."Customers" ("Id" integer PRIMARY KEY, "OwnerId" uuid);
    ALTER TABLE public."Customers" ENABLE ROW LEVEL SECURITY;
    CREATE POLICY owner_all ON public."Customers" FOR ALL TO authenticated
      USING ("OwnerId" = auth.uid() OR public.is_admin()) WITH CHECK ("OwnerId" = auth.uid() OR public.is_admin());
    CREATE TABLE public."RepaymentSchedules" (
      "ContractId" bigint, "ActualPaidPrincipal" numeric, "PrepaidPrincipalAmount" numeric, "PrincipalAmount" numeric, "IsPaid" boolean
    );
    INSERT INTO auth.users (id) VALUES ('${ids.admin}'), ('${ids.srbo}'), ('${ids.rbo}'), ('${ids.unassigned}');
    INSERT INTO public."UserRoles" VALUES ('${ids.admin}', 'master_admin'), ('${ids.srbo}', 'user_admin'), ('${ids.rbo}', 'user');
    INSERT INTO public."Customers" VALUES (1, '${ids.rbo}'), (2, '${ids.srbo}');
    INSERT INTO public."RepaymentSchedules" VALUES (1, 100000, 25000, 150000, true);
    INSERT INTO public."UserModules" VALUES ('${ids.srbo}', '{}');
  `);
  for (const table of [
    'CreditContracts', 'LoanContracts', 'Collaterals', 'CollateralAppraisals', 'PostLoanControlRecords',
    'CardContracts', 'CardSupplementaryHolders', 'MortgageContracts', 'MortgageContractCollaterals',
    'MortgageContractCreditContracts', 'SavingsBooks', 'PledgeLoans', 'PledgeLoanSavingsBooks', 'PledgeLoanRepayments',
  ]) await db.exec(`CREATE TABLE public."${table}" (id integer); ALTER TABLE public."${table}" ENABLE ROW LEVEL SECURITY;`);

  for (const file of [
    '51_view_goc_da_thu_theo_hop_dong.sql', '82_bao_cao_kqkd.sql', '87_bao_cao_no_nhom.sql',
    '88_bao_cao_thu_no_giai_ngan.sql', '20261207090000_department_dashboard_and_loan_tracking.sql',
    '20261207100000_per_user_disabled_features.sql',
  ]) await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
}, 30000);

afterAll(async () => { await db?.close(); });

describe('quyền của Tổng quan phòng và Trung tâm báo cáo', () => {
  it('SRBO đọc cả phòng và không thể ghi hồ sơ cũ đứng tên mình', async () => {
    await asRole('srbo');
    expect((await db.query('SELECT "Id" FROM "Customers" ORDER BY "Id"')).rows).toEqual([{ Id: 1 }, { Id: 2 }]);
    expect((await db.query('UPDATE "Customers" SET "OwnerId" = "OwnerId" WHERE "Id" = 2 RETURNING "Id"')).rows).toEqual([]);
    expect((await db.query('SELECT "PaidPrincipal" FROM "ContractPaidPrincipal"')).rows).toEqual([{ PaidPrincipal: '125000' }]);
    await expect(db.query('INSERT INTO "Customers" VALUES (3, $1)', [ids.rbo])).rejects.toMatchObject({ code: '42501' });
  });

  it('SRBO nhập KQKD, nợ, giải ngân và khoản vay mà chỉ Admin được cấp quyền biên tập', async () => {
    await asRole('srbo');
    await db.exec(`
      INSERT INTO "BusinessResultSheets" ("Id", "Data") VALUES ('kqkd', '{}');
      INSERT INTO "DebtGroupReports" ("Period", "FileName", "Rows", "RowCount") VALUES ('2026-11-30', 'no.xlsx', '[]', 0);
      INSERT INTO "DisbursementReports" ("Period", "FileName", "Rows", "RowCount") VALUES ('2026-11-30', 'giai-ngan.xlsx', '[]', 0);
      INSERT INTO "LoanTrackingReports" ("Period", "FileName", "Rows") VALUES ('2026-11-30', 'vay.xlsx', '[{}]');
    `);
    expect((await db.query('SELECT "RowCount", "UploadedBy" FROM "LoanTrackingReports"')).rows)
      .toEqual([{ RowCount: 1, UploadedBy: ids.srbo }]);
    expect((await db.query('SELECT "Period"::text FROM department_debt_reports()')).rows)
      .toEqual([{ Period: '2026-11-30' }]);
    await expect(db.query('INSERT INTO "BusinessResultEditors" ("UserId", "GrantedBy") VALUES ($1, $2)', [ids.rbo, ids.srbo]))
      .rejects.toMatchObject({ code: '42501' });
  });

  it.each(['rbo', 'unassigned'] as const)('%s không truy cập được dữ liệu riêng của phòng', async account => {
    await asRole(account);
    expect((await db.query('SELECT "Period" FROM "LoanTrackingReports"')).rows).toEqual([]);
    await expect(db.query('SELECT * FROM department_debt_reports()')).rejects.toMatchObject({ code: '42501' });
    await expect(db.exec(`INSERT INTO "LoanTrackingReports" ("Period", "FileName", "Rows") VALUES ('2026-12-01', 'vay.xlsx', '[{}]');`))
      .rejects.toMatchObject({ code: '42501' });
  });

  it('Admin ghi được mã và bậc RBO, và chuyển hồ sơ cũ của SRBO sang RBO', async () => {
    await asRole('admin');
    expect((await db.query('SELECT "Period" FROM department_debt_reports()')).rows).toHaveLength(1);
    await expect(db.query('UPDATE "Customers" SET "OwnerId" = $1 WHERE "Id" = 1', [ids.srbo]))
      .rejects.toMatchObject({ code: '23514' });
    const updated = await db.query('UPDATE "Customers" SET "OwnerId" = $1 WHERE "Id" = 2 RETURNING "OwnerId"', [ids.rbo]);
    expect(updated.rows).toEqual([{ OwnerId: ids.rbo }]);
    await db.query('UPDATE "UserRoles" SET "EmployeeCode" = $1, "RboLevel" = 6 WHERE "UserId" = $2', ['NV-01', ids.rbo]);
    await expect(db.query('UPDATE "UserRoles" SET "RboLevel" = 7 WHERE "UserId" = $1', [ids.rbo]))
      .rejects.toMatchObject({ code: '23514' });
  });

  it('khóa riêng báo cáo cho RBO và mở lại khi gỡ cờ', async () => {
    await asRole('rbo');
    expect((await db.query('SELECT "Period" FROM "DebtGroupReports"')).rows).toHaveLength(1);
    await db.exec('RESET ROLE');
    await db.query(`INSERT INTO public."UserModules" VALUES ($1, ARRAY['credit', 'tools'], ARRAY['reports'])`, [ids.rbo]);
    await asRole('rbo');
    expect((await db.query('SELECT "Id" FROM "Customers"')).rows.length).toBeGreaterThan(0);
    for (const table of ['DebtGroupReports', 'DisbursementReports', 'BusinessResultSheets']) {
      expect((await db.query(`SELECT * FROM "${table}"`)).rows).toEqual([]);
    }
    await expect(db.exec(`INSERT INTO "DebtGroupReports" ("Period", "FileName", "Rows", "RowCount")
      VALUES ('2026-12-31', 'no.xlsx', '[]', 0)`)).rejects.toMatchObject({ code: '42501' });
    await asRole('srbo');
    expect((await db.query('SELECT "Period" FROM "DebtGroupReports"')).rows).toHaveLength(1);
    await db.exec('RESET ROLE');
    await db.query(`UPDATE "UserModules" SET "DisabledFeatures" = '{}' WHERE "UserId" = $1`, [ids.rbo]);
    await asRole('rbo');
    expect((await db.query('SELECT "Period" FROM "DebtGroupReports"')).rows).toHaveLength(1);
  });
});
