// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const readMigration = (file: string) => readFileSync(resolve(process.cwd(), 'supabase/migrations', file), 'utf8');

const P0_MIGRATION = readMigration('20261223194500_p0_security_and_srbo_rls_fixes.sql');

const ID = {
  masterAdmin: '00000000-0000-4000-8000-000000000001',
  srbo: '00000000-0000-4000-8000-000000000002',
  rboLeader: '00000000-0000-4000-8000-000000000003',
  rbo: '00000000-0000-4000-8000-000000000004',
  rboEditor: '00000000-0000-4000-8000-000000000005',
  rboNoReports: '00000000-0000-4000-8000-000000000006',
  rboNoModules: '00000000-0000-4000-8000-000000000007',
  depositOnly: '00000000-0000-4000-8000-000000000008',
} as const;

const TEAM_A = '10000000-0000-4000-8000-000000000001';
const TEAM_B = '10000000-0000-4000-8000-000000000002';
const LEGACY_PROGRESS_ID = '20000000-0000-4000-8000-000000000001';
const RECON_LABELS = JSON.stringify(Array.from({ length: 54 }, (_, i) => `C${i + 1}`));
const RECON_DATA = JSON.stringify([['r1']]);

const EXTRA_MODULE_TABLES = [
  'DisbursementPayees',
  'OfficialDocuments',
  'Dispatches',
  'AiAnswerCache',
  'InventoryItems',
  'InventoryCategoryTemplates',
  'SaleCatalogProfiles',
  'StatementTemplates',
  'PurchaseStatements',
  'RetailInvoices',
  'QuizQuestions',
  'RatePrograms',
  'RateProgramConditions',
  'RateProgramFbeCodes',
  'RateProgramFeeOptions',
  'RateProgramPrepaymentFees',
  'RateProgramTiers',
  'CofPrograms',
  'CofRateItems',
  'CofStandardRates',
  'DepositRateAuthorities',
];

type Actor = 'anon' | keyof typeof ID;

let db: PGlite;
let refreshAnonBefore = false;

async function actAs(who: Actor) {
  await db.exec('RESET ROLE');
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [who === 'anon' ? '' : ID[who]]);
  await db.exec(`SET ROLE ${who === 'anon' ? 'anon' : 'authenticated'}`);
}

async function asRole<T = Record<string, unknown>>(who: Actor, sql: string, params: unknown[] = []) {
  await actAs(who);
  try {
    return await db.query<T>(sql, params);
  } finally {
    await db.exec('RESET ROLE');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, banned_until timestamptz);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;

    CREATE TABLE public."UserRoles" (
      "UserId" uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      "Role" text NOT NULL,
      "FullName" text
    );
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT EXISTS (SELECT 1 FROM public."UserRoles" WHERE "UserId" = auth.uid() AND "Role" IN ('master_admin', 'user_admin')) $$;
    CREATE FUNCTION public.is_master_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT EXISTS (SELECT 1 FROM public."UserRoles" WHERE "UserId" = auth.uid() AND "Role" = 'master_admin') $$;

    CREATE TABLE public."Customers" (
      "Id" bigint PRIMARY KEY,
      "CifKh" text,
      "FullName" text,
      "OwnerId" uuid REFERENCES auth.users(id),
      "ArchivedAt" timestamptz
    );
    CREATE FUNCTION public.can_access_customer(cid bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT public.is_admin() OR EXISTS (SELECT 1 FROM public."Customers" c WHERE c."Id" = cid AND c."OwnerId" = auth.uid()) $$;

    CREATE TABLE public."CreditContracts" (
      "Id" bigint PRIMARY KEY,
      "CustomerId" bigint REFERENCES public."Customers"("Id"),
      "IsClosed" boolean DEFAULT false,
      "LoanMethod" text
    );
    CREATE TABLE public."LoanContracts" (
      "Id" bigint PRIMARY KEY,
      "CustomerId" bigint REFERENCES public."Customers"("Id"),
      "IsSettled" boolean DEFAULT false,
      "DebtGroup" integer DEFAULT 1,
      "LoanMethod" text
    );
    CREATE FUNCTION public.can_access_contract(contract_id bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT public.is_admin() OR EXISTS (
        SELECT 1 FROM public."LoanContracts" lc JOIN public."Customers" c ON c."Id" = lc."CustomerId"
        WHERE lc."Id" = contract_id AND c."OwnerId" = auth.uid()
      ) $$;

    CREATE TABLE public."RepaymentSchedules" (
      "Id" bigint PRIMARY KEY,
      "ContractId" bigint REFERENCES public."LoanContracts"("Id"),
      "DueDate" date,
      "PrincipalAmount" numeric,
      "ActualPaidPrincipal" numeric,
      "PrepaidPrincipalAmount" numeric,
      "IsPaid" boolean DEFAULT false
    );
    CREATE TABLE public."Collaterals" ("Id" bigint PRIMARY KEY, "CustomerId" bigint REFERENCES public."Customers"("Id"));
    CREATE TABLE public."CollateralAppraisals" ("Id" bigint PRIMARY KEY, "CollateralId" bigint REFERENCES public."Collaterals"("Id"));
    CREATE TABLE public."MortgageContracts" ("Id" bigint PRIMARY KEY, "CustomerId" bigint REFERENCES public."Customers"("Id"));
    CREATE TABLE public."MortgageContractCollaterals" ("Id" bigint PRIMARY KEY, "MortgageContractId" bigint REFERENCES public."MortgageContracts"("Id"));
    CREATE TABLE public."MortgageContractCreditContracts" ("Id" bigint PRIMARY KEY, "MortgageContractId" bigint REFERENCES public."MortgageContracts"("Id"));
    CREATE TABLE public."CardContracts" ("Id" bigint PRIMARY KEY, "CustomerId" bigint REFERENCES public."Customers"("Id"));
    CREATE TABLE public."CardSupplementaryHolders" ("Id" bigint PRIMARY KEY, "CardContractId" bigint REFERENCES public."CardContracts"("Id"));
    CREATE TABLE public."PostLoanControlRecords" ("Id" bigint PRIMARY KEY, "CustomerId" bigint REFERENCES public."Customers"("Id"));
    CREATE TABLE public."ContractCollaterals" ("Id" bigint PRIMARY KEY, "ContractId" bigint REFERENCES public."LoanContracts"("Id"));
    CREATE TABLE public."LoanOfficers" ("Code" text PRIMARY KEY, "Name" text, "Position" text, "UserId" uuid);
    CREATE TABLE public."BlogPosts" ("Id" bigint PRIMARY KEY, "Title" text);
    CREATE TABLE public."StorageRepos" ("Kind" text NOT NULL);
    CREATE TABLE public."SystemConfig" ("Key" text PRIMARY KEY);
  `);

  for (const tbl of EXTRA_MODULE_TABLES) {
    await db.exec(`CREATE TABLE public."${tbl}" ("Id" bigint PRIMARY KEY); ALTER TABLE public."${tbl}" ENABLE ROW LEVEL SECURITY;`);
  }

  await db.exec(`
    ALTER TABLE public."UserRoles" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."Customers" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."CreditContracts" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."LoanContracts" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."RepaymentSchedules" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."Collaterals" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."CollateralAppraisals" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."MortgageContracts" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."MortgageContractCollaterals" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."MortgageContractCreditContracts" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."CardContracts" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."CardSupplementaryHolders" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."PostLoanControlRecords" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."ContractCollaterals" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."LoanOfficers" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."BlogPosts" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."StorageRepos" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."SystemConfig" ENABLE ROW LEVEL SECURITY;

    GRANT SELECT ON public."UserRoles" TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      public."Customers", public."CreditContracts", public."LoanContracts", public."RepaymentSchedules",
      public."Collaterals", public."CollateralAppraisals", public."MortgageContracts",
      public."MortgageContractCollaterals", public."MortgageContractCreditContracts",
      public."CardContracts", public."CardSupplementaryHolders", public."PostLoanControlRecords",
      public."ContractCollaterals", public."LoanOfficers", public."BlogPosts"
    TO authenticated, service_role;

    CREATE POLICY roles_read ON public."UserRoles" FOR SELECT TO authenticated
      USING ("UserId" = auth.uid() OR public.is_admin());
    CREATE POLICY customers_all ON public."Customers" FOR ALL TO authenticated
      USING (public.is_admin() OR "OwnerId" = auth.uid())
      WITH CHECK (public.is_admin() OR "OwnerId" = auth.uid());
    CREATE POLICY officers_read ON public."LoanOfficers" FOR SELECT TO authenticated USING (true);
    CREATE POLICY repayment_all ON public."RepaymentSchedules" FOR ALL TO authenticated
      USING (public.can_access_contract("ContractId")) WITH CHECK (public.can_access_contract("ContractId"));
  `);

  for (const tbl of ['CreditContracts', 'LoanContracts', 'Collaterals', 'MortgageContracts', 'CardContracts', 'PostLoanControlRecords']) {
    await db.exec(`
      CREATE POLICY own_all ON public."${tbl}" FOR ALL TO authenticated
        USING (public.can_access_customer("CustomerId"))
        WITH CHECK (public.can_access_customer("CustomerId"));
    `);
  }

  await db.exec(`
    CREATE FUNCTION public.refresh_all_debt_groups()
    RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
    AS $fn$
    DECLARE
      today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
      n integer;
    BEGIN
      WITH maxo AS (
        SELECT c."Id" AS cid,
          COALESCE(MAX(CASE WHEN s."IsPaid" IS NOT TRUE AND s."DueDate" < today
                            THEN today - s."DueDate" END), 0) AS d
        FROM public."LoanContracts" c
        LEFT JOIN public."RepaymentSchedules" s ON s."ContractId" = c."Id"
        WHERE c."IsSettled" IS NOT TRUE
        GROUP BY c."Id"
      ),
      grp AS (
        SELECT cid,
          CASE
            WHEN d BETWEEN 10 AND 90 THEN 2
            WHEN d BETWEEN 91 AND 180 THEN 3
            WHEN d BETWEEN 181 AND 360 THEN 4
            WHEN d > 360 THEN 5
            ELSE 1
          END AS g
        FROM maxo
      )
      UPDATE public."LoanContracts" c
      SET "DebtGroup" = GREATEST(COALESCE(c."DebtGroup", 1), grp.g)
      FROM grp
      WHERE c."Id" = grp.cid
        AND GREATEST(COALESCE(c."DebtGroup", 1), grp.g) IS DISTINCT FROM c."DebtGroup";
      GET DIAGNOSTICS n = ROW_COUNT;
      RETURN n;
    END;
    $fn$;
    REVOKE ALL ON FUNCTION public.refresh_all_debt_groups() FROM public;
  `);

  refreshAnonBefore = (
    await db.query<{ ok: boolean }>(`SELECT has_function_privilege('anon', 'public.refresh_all_debt_groups()', 'execute') AS ok`)
  ).rows[0].ok;

  for (const file of [
    '51_view_goc_da_thu_theo_hop_dong.sql',
    '65_user_modules.sql',
    '76_huy_dong_cam_co.sql',
    '82_bao_cao_kqkd.sql',
    '87_bao_cao_no_nhom.sql',
    '88_bao_cao_thu_no_giai_ngan.sql',
    '20261020103219_team_membership_read_scope.sql',
    '20261020110208_team_membership_statement_time.sql',
    '20261020111441_team_kpi_period_targets.sql',
    '20261020112341_team_kpi_observation_import.sql',
    '20261020113521_team_kpi_period_close.sql',
    '20261020115051_team_read_request_scope.sql',
    '20261020130541_loan_progress_entries.sql',
    '20261020134007_loan_progress_team_assignment.sql',
    '20261020134855_loan_progress_editor_customer_guard.sql',
  ]) {
    await db.exec(readMigration(file));
  }

  await db.exec(`
    GRANT SELECT, INSERT, UPDATE, DELETE ON public."UserModules" TO authenticated, service_role;

    INSERT INTO auth.users (id) VALUES
      ('${ID.masterAdmin}'), ('${ID.srbo}'), ('${ID.rboLeader}'), ('${ID.rbo}'),
      ('${ID.rboEditor}'), ('${ID.rboNoReports}'), ('${ID.rboNoModules}'), ('${ID.depositOnly}');

    INSERT INTO public."UserRoles" ("UserId", "Role", "FullName") VALUES
      ('${ID.masterAdmin}', 'master_admin', 'Master Admin'),
      ('${ID.srbo}', 'user_admin', 'SRBO'),
      ('${ID.rboLeader}', 'user', 'RBO Leader'),
      ('${ID.rbo}', 'user', 'RBO Member'),
      ('${ID.rboEditor}', 'user', 'RBO Editor'),
      ('${ID.rboNoReports}', 'user', 'RBO No Reports'),
      ('${ID.rboNoModules}', 'user', 'RBO No Modules'),
      ('${ID.depositOnly}', 'user', 'Deposit Only');

    INSERT INTO public."Teams" ("Id", "Name", "IsActive") VALUES
      ('${TEAM_A}', 'Team A', true),
      ('${TEAM_B}', 'Team B', true);

    INSERT INTO public."TeamMemberships" ("TeamId", "UserId", "TeamRole", "EffectiveFrom", "ChangeReason") VALUES
      ('${TEAM_A}', '${ID.rboLeader}', 'leader', '2026-08-01 00:00:00+07', 'Seed'),
      ('${TEAM_A}', '${ID.rbo}', 'member', '2026-08-01 00:00:00+07', 'Seed'),
      ('${TEAM_B}', '${ID.rboEditor}', 'leader', '2026-08-01 00:00:00+07', 'Seed');

    INSERT INTO public."LoanProgressEntries" ("Id", "OwnerId", "TeamId", "Month", "CustomerKind", "CustomerName", "Amount", "CaseType", "LoanTerm", "Stage")
    VALUES ('${LEGACY_PROGRESS_ID}', '${ID.rbo}', NULL, '2026-10', 'new', 'Hồ sơ cũ', 500000000, 'Mới', 'Ngắn hạn', 'Mới nhận hồ sơ');
  `);

  for (const file of [
    '20261020135338_loan_progress_assignee.sql',
    '20261207090000_department_dashboard_and_loan_tracking.sql',
    '20261207100000_per_user_disabled_features.sql',
    '20261207163000_customer_portfolio_classification.sql',
    '20261207163100_save_kqkd_deposit_classification.sql',
    '20261207170000_customer_deposit_report_accounts.sql',
    '20261207183000_classify_customers_with_open_credit_contracts.sql',
    '20261208093548_distinct_customer_pledge_portfolio.sql',
    '20261208100254_separate_deposit_management_access.sql',
    '20261208101824_deposit_only_crm_module.sql',
    '20261216081611_report_staff_directory.sql',
    '20261216093341_kqkd_department_debt.sql',
    '20261216110543_save_kqkd_disbursements.sql',
    '20261217063632_kpi_reconciliation_history.sql',
  ]) {
    await db.exec(readMigration(file));
  }

  await db.exec(`
    INSERT INTO public."UserModules" ("UserId", "Modules", "DisabledFeatures") VALUES
      ('${ID.srbo}', '{}', '{}'),
      ('${ID.rboLeader}', ARRAY['credit', 'tools'], '{}'),
      ('${ID.rbo}', ARRAY['credit', 'tools'], '{}'),
      ('${ID.rboEditor}', ARRAY['credit', 'tools'], '{}'),
      ('${ID.rboNoReports}', ARRAY['credit', 'tools'], ARRAY['reports']),
      ('${ID.rboNoModules}', '{}', '{}'),
      ('${ID.depositOnly}', ARRAY['deposit'], '{}');

    INSERT INTO public."BusinessResultEditors" ("UserId", "GrantedBy")
    VALUES ('${ID.rboEditor}', '${ID.masterAdmin}');

    INSERT INTO public."Customers" ("Id", "CifKh", "FullName", "OwnerId") VALUES
      (1, '00101', 'Khách Leader', '${ID.rboLeader}'),
      (2, '00102', 'Khách RBO', '${ID.rbo}'),
      (3, '00103', 'Khách Editor', '${ID.rboEditor}'),
      (4, '00104', 'Khách NoReports', '${ID.rboNoReports}'),
      (5, '00105', 'Khách NoModules', '${ID.rboNoModules}'),
      (6, '00106', 'Khách DepositOnly', '${ID.depositOnly}');

    INSERT INTO public."LoanOfficers" ("Code", "Name", "Position", "UserId")
    VALUES ('GDV01', 'Giao dịch viên', 'teller_cashier', '${ID.depositOnly}');
    INSERT INTO app_deposits."CustomerAssignments" ("CustomerId", "OfficerCode")
    VALUES (1, 'GDV01');

    INSERT INTO public."LoanContracts" ("Id", "CustomerId", "IsSettled", "DebtGroup", "LoanMethod") VALUES
      (1001, 1, false, 1, 'Cho vay từng lần'),
      (1005, 5, false, 1, 'Cho vay từng lần'),
      (1006, 6, false, 1, 'Cho vay từng lần');

    INSERT INTO public."RepaymentSchedules" ("Id", "ContractId", "DueDate", "PrincipalAmount", "ActualPaidPrincipal", "PrepaidPrincipalAmount", "IsPaid") VALUES
      (1, 1001, '2025-01-01', 150000, 100000, 25000, false),
      (2, 1005, '2026-10-01', 50000, 50000, 0, true),
      (3, 1006, '2026-10-01', 60000, 60000, 0, true);

    INSERT INTO public."SavingsBooks" ("Id", "CustomerId", "BookNumber", "Amount") VALUES
      (101, 1, 'STK-101', 500000000),
      (102, 1, 'STK-102', 400000000),
      (105, 5, 'STK-105', 300000000),
      (106, 6, 'STK-106', 200000000);

    INSERT INTO public."PledgeLoans" ("Id", "CustomerId", "ContractNumber", "Amount", "InterestRate", "DisbursementDate", "DueDate") VALUES
      (201, 1, 'CC-201', 300000000, 6.5, '2026-08-01', '2027-02-01'),
      (205, 5, 'CC-205', 200000000, 6.5, '2026-08-01', '2027-02-01'),
      (206, 6, 'CC-206', 100000000, 6.5, '2026-08-01', '2027-02-01');

    INSERT INTO public."PledgeLoanSavingsBooks" ("Id", "PledgeLoanId", "SavingsBookId", "PrincipalCovered") VALUES
      (301, 201, 102, 300000000),
      (305, 205, 105, 200000000),
      (306, 206, 106, 100000000);

    INSERT INTO public."PledgeLoanRepayments" ("Id", "PledgeLoanId", "RepaymentDate", "Kind", "PrincipalPaid") VALUES
      (401, 201, '2026-09-01', 'partial', 50000000),
      (405, 205, '2026-09-01', 'partial', 20000000),
      (406, 206, '2026-09-01', 'partial', 10000000);

    INSERT INTO public."CustomerDepositReports" ("Period", "CustomerCifs") VALUES
      ('2026-10-31', ARRAY['101', '104']);
  `);

  await asRole(
    'masterAdmin',
    `INSERT INTO public."DebtGroupReports" ("Period", "FileName", "Rows", "RowCount") VALUES (
       '2026-10-31',
       'debt-10.xlsx',
       '[{"customerCode":"00101","cicGroup":3,"totalDebt":100},{"customerCode":"00104","cicGroup":4,"totalDebt":500},{"customerCode":"00105","cicGroup":2,"totalDebt":200},{"customerCode":"00106","cicGroup":2,"totalDebt":150}]'::jsonb,
       4
     )`,
  );
  await asRole(
    'masterAdmin',
    `INSERT INTO public."LoanTrackingReports" ("Period", "FileName", "Rows") VALUES (
       '2026-10-31',
       'track-10.xlsx',
       '[{"customerCode":"104","convertedBalance":500}]'::jsonb
     )`,
  );
  await asRole(
    'masterAdmin',
    `INSERT INTO public."DisbursementReports" ("Period", "FileName", "Rows", "RowCount") VALUES (
       '2026-10-31',
       'disb-10.xlsx',
       '[{"customerCode":"101","loanType":"TDCN CV BO SUNG VLD","closingBalance":100},{"customerCode":"104","loanType":"TDCN CV CAM CO STK VND","closingBalance":500}]'::jsonb,
       2
     )`,
  );

  await db.exec(P0_MIGRATION);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe.sequential('P0 migration: idempotency', () => {
  it('chạy lại migration lần hai không lỗi', async () => {
    await db.exec('RESET ROLE');
    await expect(db.exec(P0_MIGRATION)).resolves.toBeDefined();
  });
});

describe.sequential('B3: SRBO truy cập TeamMemberships, kpi_reconciliation_months, LoanProgressEntries mà không có quyền quản trị team', () => {
  it('SRBO đọc đủ TeamMemberships mọi team, ghi được đối soát KPI và báo cáo tiến độ', async () => {
    const memberships = await asRole('srbo', 'SELECT "UserId" FROM public."TeamMemberships" ORDER BY "UserId"');
    expect(memberships.rows).toHaveLength(3);

    await asRole(
      'srbo',
      `INSERT INTO public.kpi_reconciliation_months (team_id, month, labels, data)
       VALUES ($1, '2026-10', $2::jsonb, $3::jsonb)`,
      [TEAM_A, RECON_LABELS, RECON_DATA],
    );
    const updatedRecon = await asRole(
      'srbo',
      `UPDATE public.kpi_reconciliation_months SET data = '[["r2"]]'::jsonb
       WHERE team_id = $1 AND month = '2026-10' RETURNING month`,
      [TEAM_A],
    );
    expect(updatedRecon.rows).toEqual([{ month: '2026-10' }]);

    const legacyVisible = await asRole('srbo', 'SELECT "Id" FROM public."LoanProgressEntries"');
    expect(legacyVisible.rows).toHaveLength(1);

    const assignedLegacy = await asRole(
      'srbo',
      `UPDATE public."LoanProgressEntries" SET "TeamId" = $1, "AssigneeId" = $2
       WHERE "Id" = $3 RETURNING "TeamId"`,
      [TEAM_A, ID.rbo, LEGACY_PROGRESS_ID],
    );
    expect(assignedLegacy.rows).toEqual([{ TeamId: TEAM_A }]);

    const inserted = await asRole(
      'srbo',
      `INSERT INTO public."LoanProgressEntries" ("TeamId", "AssigneeId", "Month", "CustomerKind", "CustomerName", "Amount", "CaseType", "LoanTerm", "Stage")
       VALUES ($1, $2, '2026-10', 'new', 'Khách SRBO nhập', 100000000, 'Mới', 'Ngắn hạn', 'Mới nhận hồ sơ')
       RETURNING "TeamId", "OwnerId"`,
      [TEAM_A, ID.rbo],
    );
    expect(inserted.rows).toEqual([{ TeamId: TEAM_A, OwnerId: ID.srbo }]);
  });

  it('SRBO không có quyền master_admin: không tạo team, không gán thành viên', async () => {
    const canManage = await asRole<{ ok: boolean }>('srbo', 'SELECT app_team.can_manage_teams() AS ok');
    expect(canManage.rows[0].ok).toBe(false);
    await expect(asRole('srbo', `INSERT INTO public."Teams" ("Name") VALUES ('Cấm')`)).rejects.toMatchObject({ code: '42501' });
    await expect(
      asRole('srbo', `SELECT public.assign_team_member($1, $2, 'member', 'Cấm')`, [TEAM_B, ID.rbo]),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('SRBO bị khóa (banned_until tương lai) bị chặn trên cả 3 bảng', async () => {
    await db.exec(`RESET ROLE; UPDATE auth.users SET banned_until = '2099-01-01 00:00:00+00' WHERE id = '${ID.srbo}'`);
    try {
      expect((await asRole('srbo', 'SELECT * FROM public."TeamMemberships"')).rows).toEqual([]);
      expect((await asRole('srbo', 'SELECT * FROM public.kpi_reconciliation_months')).rows).toEqual([]);
      expect((await asRole('srbo', 'SELECT * FROM public."LoanProgressEntries"')).rows).toEqual([]);
      await expect(
        asRole(
          'srbo',
          `INSERT INTO public.kpi_reconciliation_months (team_id, month, labels, data)
           VALUES ($1, '2026-11', $2::jsonb, $3::jsonb)`,
          [TEAM_B, RECON_LABELS, RECON_DATA],
        ),
      ).rejects.toMatchObject({ code: '42501' });
    } finally {
      await db.exec(`RESET ROLE; UPDATE auth.users SET banned_until = NULL WHERE id = '${ID.srbo}'`);
    }
  });

  it('Master Admin giữ toàn quyền; RBO thường, không module, deposit-only và anon bị giới hạn đúng phạm vi', async () => {
    const adminCanManage = await asRole<{ ok: boolean }>('masterAdmin', 'SELECT app_team.can_manage_teams() AS ok');
    expect(adminCanManage.rows[0].ok).toBe(true);
    expect((await asRole('masterAdmin', 'SELECT * FROM public.kpi_reconciliation_months')).rows).toHaveLength(1);

    expect((await asRole('rboLeader', 'SELECT "UserId" FROM public."TeamMemberships" ORDER BY "UserId"')).rows).toHaveLength(2);
    expect((await asRole('rboLeader', 'SELECT month FROM public.kpi_reconciliation_months')).rows).toEqual([{ month: '2026-10' }]);
    await expect(
      asRole(
        'rboLeader',
        `INSERT INTO public.kpi_reconciliation_months (team_id, month, labels, data)
         VALUES ($1, '2026-11', $2::jsonb, $3::jsonb)`,
        [TEAM_B, RECON_LABELS, RECON_DATA],
      ),
    ).rejects.toMatchObject({ code: '42501' });

    expect((await asRole('rbo', 'SELECT "UserId" FROM public."TeamMemberships"')).rows).toEqual([{ UserId: ID.rbo }]);
    expect((await asRole('rbo', 'SELECT * FROM public.kpi_reconciliation_months')).rows).toEqual([]);
    await expect(
      asRole(
        'rbo',
        `INSERT INTO public.kpi_reconciliation_months (team_id, month, labels, data)
         VALUES ($1, '2026-11', $2::jsonb, $3::jsonb)`,
        [TEAM_A, RECON_LABELS, RECON_DATA],
      ),
    ).rejects.toMatchObject({ code: '42501' });
    expect((await asRole('rbo', 'SELECT "Id" FROM public."LoanProgressEntries"')).rows).toHaveLength(2);
    expect(
      (await asRole('rbo', `UPDATE public."LoanProgressEntries" SET "Stage" = 'Thu thập hồ sơ' RETURNING "Id"`)).rows,
    ).toEqual([]);

    for (const restricted of ['rboNoModules', 'depositOnly'] as const) {
      expect((await asRole(restricted, 'SELECT * FROM public."TeamMemberships"')).rows).toEqual([]);
      expect((await asRole(restricted, 'SELECT * FROM public.kpi_reconciliation_months')).rows).toEqual([]);
      expect((await asRole(restricted, 'SELECT * FROM public."LoanProgressEntries"')).rows).toEqual([]);
    }

    await expect(asRole('anon', 'SELECT * FROM public.kpi_reconciliation_months')).rejects.toMatchObject({ code: '42501' });
    await expect(asRole('anon', 'SELECT * FROM public."LoanProgressEntries"')).rejects.toMatchObject({ code: '42501' });
  });
});

describe.sequential('S2: save_kqkd_with_debt_reports chặn RBO editor ghi KqkdDepartmentDebt và kiểm định dạng', () => {
  it('RBO editor lưu KQKD với mảng rỗng được, nhưng bị chặn 42501 khi gửi debt_reports', async () => {
    const saved = await asRole<{ Version: number }>(
      'rboEditor',
      `SELECT "Version" FROM public.save_kqkd_with_debt_reports($1::jsonb, $2, $3::jsonb, $4::jsonb)`,
      ['{"title":"KQKD"}', null, '[]', '[]'],
    );
    expect(Number(saved.rows[0].Version)).toBe(1);

    await expect(
      asRole(
        'rboEditor',
        `SELECT * FROM public.save_kqkd_with_debt_reports($1::jsonb, $2, $3::jsonb, $4::jsonb)`,
        ['{"title":"Hijack"}', 1, '[]', '[{"day":"2026-10-31","rows":[{"customerCode":"001"}]}]'],
      ),
    ).rejects.toMatchObject({ code: '42501' });

    await expect(
      asRole(
        'rboEditor',
        `SELECT * FROM public.save_kqkd_with_debt_reports($1::jsonb, $2, $3::jsonb, $4::jsonb)`,
        ['{"title":"Hijack"}', 1, '[{"day":"2026-10-31","cifs":["101"]}]', '[]'],
      ),
    ).rejects.toMatchObject({ code: '42501' });

    const debtRows = await db.query('SELECT * FROM public."KqkdDepartmentDebt"');
    expect(debtRows.rows).toEqual([]);
    const sheet = await db.query<{ Version: number }>(`SELECT "Version" FROM public."BusinessResultSheets" WHERE "Id" = 'kqkd'`);
    expect(Number(sheet.rows[0].Version)).toBe(1);
  });

  it('RBO thường, không module, deposit-only và anon không gọi được save_kqkd_with_debt_reports', async () => {
    for (const who of ['anon', 'rbo', 'rboNoModules', 'depositOnly'] as const) {
      await expect(
        asRole(
          who,
          `SELECT * FROM public.save_kqkd_with_debt_reports($1::jsonb, $2, $3::jsonb, $4::jsonb)`,
          ['{"title":"Bad"}', 1, '[]', '[]'],
        ),
      ).rejects.toMatchObject({ code: '42501' });
    }
  });

  it('SRBO và Master Admin ghi KqkdDepartmentDebt hợp lệ được và bị từ chối khi sai khuôn JSONB', async () => {
    for (const badPayload of [
      '{}',
      '[123]',
      '[{"day":"","rows":[]}]',
      '[{"day":"2026-10-31","rows":{}}]',
      '[{"day":"2026-10-31","rows":[123]}]',
    ]) {
      await expect(
        asRole(
          'srbo',
          `SELECT * FROM public.save_kqkd_with_debt_reports($1::jsonb, $2, $3::jsonb, $4::jsonb)`,
          ['{"title":"Bad"}', 1, '[]', badPayload],
        ),
      ).rejects.toMatchObject({ code: '22023' });
    }

    const v2 = await asRole<{ Version: number }>(
      'srbo',
      `SELECT "Version" FROM public.save_kqkd_with_debt_reports($1::jsonb, $2, $3::jsonb, $4::jsonb)`,
      ['{"title":"SRBO"}', 1, '[]', '[{"day":"2026-10-31","rows":[{"customerCode":"001","totalDebt":10}]}]'],
    );
    expect(Number(v2.rows[0].Version)).toBe(2);

    const v3 = await asRole<{ Version: number }>(
      'masterAdmin',
      `SELECT "Version" FROM public.save_kqkd_with_debt_reports($1::jsonb, $2, $3::jsonb, $4::jsonb)`,
      ['{"title":"Admin"}', 2, '[]', '[{"day":"2026-10-31","rows":[{"customerCode":"001","totalDebt":25}]}]'],
    );
    expect(Number(v3.rows[0].Version)).toBe(3);

    const stored = await asRole<{ Rows: Array<{ totalDebt: number }> }>(
      'srbo',
      `SELECT "Rows" FROM public."KqkdDepartmentDebt" WHERE "Period" = '2026-10-31'`,
    );
    expect(stored.rows[0].Rows[0].totalDebt).toBe(25);
  });
});

describe.sequential('S3: chặn bypass DELETE qua UPDATE chiếm UploadedBy trên DebtGroupReports & DisbursementReports', () => {
  const TABLES = ['DebtGroupReports', 'DisbursementReports'] as const;

  it.each(TABLES)('%s: RBO không thể UPDATE hay chiếm UploadedBy kỳ của Admin để DELETE', async (table) => {
    const upd = await asRole(
      'rbo',
      `UPDATE public."${table}" SET "FileName" = 'hijack.xlsx', "UploadedBy" = $1 WHERE "Period" = '2026-10-31' RETURNING "UploadedBy"`,
      [ID.rbo],
    );
    expect(upd.rows).toEqual([]);

    await expect(
      asRole(
        'rbo',
        `INSERT INTO public."${table}" ("Period", "FileName", "Rows", "RowCount", "UploadedBy")
         VALUES ('2026-10-31', 'hijack.xlsx', '[]'::jsonb, 0, $1)
         ON CONFLICT ("Period") DO UPDATE SET "FileName" = EXCLUDED."FileName"`,
        [ID.rbo],
      ),
    ).rejects.toMatchObject({ code: '42501' });

    const del = await asRole('rbo', `DELETE FROM public."${table}" WHERE "Period" = '2026-10-31' RETURNING "Period"`);
    expect(del.rows).toEqual([]);

    const owner = await db.query<{ UploadedBy: string }>(
      `SELECT "UploadedBy" FROM public."${table}" WHERE "Period" = '2026-10-31'`,
    );
    expect(owner.rows[0].UploadedBy).toBe(ID.masterAdmin);
  });

  it.each(TABLES)('%s: SRBO cập nhật kỳ phòng được nhưng giữ nguyên UploadedBy gốc và không xóa được kỳ của Admin', async (table) => {
    const upd = await asRole<{ FileName: string; UploadedBy: string }>(
      'srbo',
      `UPDATE public."${table}" SET "FileName" = 'srbo-refresh.xlsx', "UploadedBy" = $1
       WHERE "Period" = '2026-10-31' RETURNING "FileName", "UploadedBy"`,
      [ID.srbo],
    );
    expect(upd.rows).toEqual([{ FileName: 'srbo-refresh.xlsx', UploadedBy: ID.masterAdmin }]);

    const del = await asRole('srbo', `DELETE FROM public."${table}" WHERE "Period" = '2026-10-31' RETURNING "Period"`);
    expect(del.rows).toEqual([]);

    const own = await asRole<{ UploadedBy: string }>(
      'rbo',
      `INSERT INTO public."${table}" ("Period", "FileName", "Rows", "RowCount", "UploadedBy")
       VALUES ('2026-08-31', 'rbo.xlsx', '[]'::jsonb, 0, $1) RETURNING "UploadedBy"`,
      [ID.masterAdmin],
    );
    expect(own.rows[0].UploadedBy).toBe(ID.rbo);

    const ownUpd = await asRole<{ UploadedBy: string }>(
      'rbo',
      `UPDATE public."${table}" SET "FileName" = 'rbo-v2.xlsx' WHERE "Period" = '2026-08-31' RETURNING "UploadedBy"`,
    );
    expect(ownUpd.rows[0].UploadedBy).toBe(ID.rbo);

    expect(
      (await asRole('rboEditor', `UPDATE public."${table}" SET "FileName" = 'other.xlsx' WHERE "Period" = '2026-08-31' RETURNING "Period"`)).rows,
    ).toEqual([]);

    const ownDel = await asRole('rbo', `DELETE FROM public."${table}" WHERE "Period" = '2026-08-31' RETURNING "Period"`);
    expect(ownDel.rows).toHaveLength(1);

    for (const blocked of ['rboNoModules', 'depositOnly', 'rboNoReports'] as const) {
      expect((await asRole(blocked, `SELECT * FROM public."${table}"`)).rows).toEqual([]);
    }
    await expect(asRole('anon', `SELECT * FROM public."${table}"`)).rejects.toMatchObject({ code: '42501' });
  });
});

describe.sequential('S4: chính sách RESTRICTIVE theo module trên 4 bảng Huy động & Cầm cố', () => {
  const PLEDGE_TABLES = ['PledgeLoans', 'PledgeLoanSavingsBooks', 'PledgeLoanRepayments'] as const;

  it('RBO bị thu hồi toàn bộ module không đọc/ghi được cả 4 bảng dù vẫn là OwnerId khách hàng', async () => {
    for (const table of ['SavingsBooks', ...PLEDGE_TABLES]) {
      expect((await asRole('rboNoModules', `SELECT * FROM public."${table}"`)).rows).toEqual([]);
    }
    await expect(
      asRole(
        'rboNoModules',
        `INSERT INTO public."SavingsBooks" ("Id", "CustomerId", "BookNumber", "Amount") VALUES (901, 5, 'STK-901', 1000000)`,
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      asRole(
        'rboNoModules',
        `INSERT INTO public."PledgeLoans" ("Id", "CustomerId", "ContractNumber", "Amount", "InterestRate", "DisbursementDate", "DueDate")
         VALUES (902, 5, 'CC-902', 1000000, 6.5, '2026-08-01', '2027-02-01')`,
      ),
    ).rejects.toMatchObject({ code: '42501' });
    expect(
      (await asRole('rboNoModules', `UPDATE public."SavingsBooks" SET "Note" = 'x' WHERE "Id" = 105 RETURNING "Id"`)).rows,
    ).toEqual([]);
    await expect(
      asRole(
        'rboNoModules',
        `SELECT public.save_pledge_loan($1::jsonb, $2::jsonb)`,
        [
          JSON.stringify({
            CustomerId: 5,
            ContractNumber: 'CC-BLOCKED',
            Amount: 1000000,
            InterestRate: 6.5,
            DisbursementDate: '2026-08-01',
            DueDate: '2027-02-01',
          }),
          JSON.stringify([{ SavingsBookId: 105, PrincipalCovered: 1000000 }]),
        ],
      ),
    ).rejects.toThrow();
    await expect(
      asRole(
        'rboNoModules',
        `SELECT public.record_pledge_repayment(205, $1::jsonb, NULL)`,
        [JSON.stringify({ RepaymentDate: '2026-10-01', Kind: 'partial', PrincipalPaid: 10000000, InterestPaid: 0, PenaltyPaid: 0 })],
      ),
    ).rejects.toThrow();
  });

  it('deposit-only giữ nguyên quyền đọc/thêm/sửa sổ được bàn giao, bị chặn xóa sổ và chặn toàn bộ bảng cầm cố', async () => {
    const books = await asRole<{ Id: number }>('depositOnly', 'SELECT "Id" FROM public."SavingsBooks" ORDER BY "Id"');
    expect(books.rows).toEqual([{ Id: 101 }, { Id: 102 }]);

    const edited = await asRole<{ Note: string }>(
      'depositOnly',
      `UPDATE public."SavingsBooks" SET "Note" = 'Cập nhật GDV' WHERE "Id" = 101 RETURNING "Note"`,
    );
    expect(edited.rows).toEqual([{ Note: 'Cập nhật GDV' }]);

    const added = await asRole<{ Id: number }>(
      'depositOnly',
      `INSERT INTO public."SavingsBooks" ("Id", "CustomerId", "BookNumber", "Amount")
       VALUES (199, 1, 'STK-GDV-199', 50000000) RETURNING "Id"`,
    );
    expect(added.rows).toEqual([{ Id: 199 }]);

    expect(
      (await asRole('depositOnly', `DELETE FROM public."SavingsBooks" WHERE "Id" = 199 RETURNING "Id"`)).rows,
    ).toEqual([]);

    for (const table of PLEDGE_TABLES) {
      expect((await asRole('depositOnly', `SELECT * FROM public."${table}"`)).rows).toEqual([]);
    }
    await expect(
      asRole(
        'depositOnly',
        `INSERT INTO public."PledgeLoans" ("Id", "CustomerId", "ContractNumber", "Amount", "InterestRate", "DisbursementDate", "DueDate")
         VALUES (903, 6, 'CC-903', 1000000, 6.5, '2026-08-01', '2027-02-01')`,
      ),
    ).rejects.toMatchObject({ code: '42501' });

    await db.exec('RESET ROLE; DELETE FROM public."SavingsBooks" WHERE "Id" = 199');
  });

  it('RBO có credit, SRBO (chỉ đọc), Master Admin (toàn quyền) và anon (bị chặn) hoạt động đúng', async () => {
    expect((await asRole('rboLeader', 'SELECT "Id" FROM public."SavingsBooks" ORDER BY "Id"')).rows).toEqual([
      { Id: 101 },
      { Id: 102 },
    ]);
    expect((await asRole('rboLeader', 'SELECT "Id" FROM public."PledgeLoans"')).rows).toEqual([{ Id: 201 }]);

    expect((await asRole('srbo', 'SELECT "Id" FROM public."SavingsBooks" ORDER BY "Id"')).rows).toHaveLength(4);
    expect((await asRole('srbo', 'SELECT "Id" FROM public."PledgeLoans" ORDER BY "Id"')).rows).toHaveLength(3);
    await expect(
      asRole(
        'srbo',
        `INSERT INTO public."SavingsBooks" ("Id", "CustomerId", "BookNumber", "Amount") VALUES (904, 1, 'STK-SRBO', 1000000)`,
      ),
    ).rejects.toMatchObject({ code: '42501' });

    expect((await asRole('masterAdmin', 'SELECT "Id" FROM public."PledgeLoans"')).rows).toHaveLength(3);

    for (const table of ['SavingsBooks', ...PLEDGE_TABLES]) {
      await expect(asRole('anon', `SELECT * FROM public."${table}"`)).rejects.toMatchObject({ code: '42501' });
    }
  });
});

describe.sequential('S5: customer_portfolio_classification(_v2) và ContractPaidPrincipal ép UserModules & DisabledFeatures', () => {
  it('anon không có EXECUTE trên cả hai hàm phân loại và bị chặn đọc ContractPaidPrincipal', async () => {
    const privs = await db.query<{ fn: string; ok: boolean }>(`
      SELECT 'v1' AS fn, has_function_privilege('anon', 'public.customer_portfolio_classification(bigint[])', 'execute') AS ok
      UNION ALL
      SELECT 'v2' AS fn, has_function_privilege('anon', 'public.customer_portfolio_classification_v2(bigint[])', 'execute') AS ok
    `);
    expect(privs.rows).toEqual([
      { fn: 'v1', ok: false },
      { fn: 'v2', ok: false },
    ]);
    await expect(
      asRole('anon', 'SELECT * FROM public.customer_portfolio_classification(ARRAY[1,4,5,6]::bigint[])'),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      asRole('anon', 'SELECT * FROM public.customer_portfolio_classification_v2(ARRAY[1,4,5,6]::bigint[])'),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(asRole('anon', 'SELECT * FROM public."ContractPaidPrincipal"')).rejects.toMatchObject({ code: '42501' });
  });

  it('RBO không module và deposit-only nhận rỗng từ cả hai hàm phân loại và view ContractPaidPrincipal', async () => {
    for (const who of ['rboNoModules', 'depositOnly'] as const) {
      expect(
        (await asRole(who, 'SELECT * FROM public.customer_portfolio_classification(ARRAY[1,4,5,6]::bigint[])')).rows,
      ).toEqual([]);
      expect(
        (await asRole(who, 'SELECT * FROM public.customer_portfolio_classification_v2(ARRAY[1,4,5,6]::bigint[])')).rows,
      ).toEqual([]);
      expect((await asRole(who, 'SELECT * FROM public."ContractPaidPrincipal"')).rows).toEqual([]);
    }
  });

  it('RBO bị tắt feature reports không nhận dữ liệu suy từ bảng báo cáo phòng', async () => {
    const v1 = await asRole(
      'rboNoReports',
      `SELECT "CustomerId", "HasLoan", "HasDeposit", "DebtGroup", "DebtPeriod"::text
       FROM public.customer_portfolio_classification(ARRAY[1,4,5,6]::bigint[])`,
    );
    expect(v1.rows).toEqual([
      { CustomerId: 4, HasLoan: false, HasDeposit: false, DebtGroup: null, DebtPeriod: null },
    ]);

    const v2 = await asRole(
      'rboNoReports',
      `SELECT "CustomerId", "HasLoan", "HasDeposit", "HasPledge", "DebtGroup"
       FROM public.customer_portfolio_classification_v2(ARRAY[1,4,5,6]::bigint[])`,
    );
    expect(v2.rows).toEqual([
      { CustomerId: 4, HasLoan: false, HasDeposit: false, HasPledge: false, DebtGroup: null },
    ]);
  });

  it('không tính cầm cố là vay thường và giữ khách có cả hai loại hợp đồng', async () => {
    await db.exec('BEGIN');
    try {
      await db.exec(`INSERT INTO public."LoanContracts" ("Id", "CustomerId", "LoanMethod")
        VALUES (9010, 4, 'Cầm cố sổ tiết kiệm'), (9011, 5, 'Cầm cố sổ tiết kiệm')`);
      const result = await asRole('masterAdmin', `SELECT "CustomerId", "HasLoan", "HasPledge"
        FROM public.customer_portfolio_classification_v2(ARRAY[4,5]::bigint[]) ORDER BY "CustomerId"`);
      expect(result.rows).toEqual([
        { CustomerId: 4, HasLoan: false, HasPledge: true },
        { CustomerId: 5, HasLoan: true, HasPledge: true },
      ]);
    } finally {
      await db.exec('ROLLBACK');
    }
  });

  it('RBO có credit, SRBO và Master Admin vẫn nhận đúng kết quả phân loại và gốc đã thu', async () => {
    const rboV1 = await asRole(
      'rboLeader',
      `SELECT "CustomerId", "HasLoan", "HasDeposit", "DebtGroup"
       FROM public.customer_portfolio_classification(ARRAY[1,4,5,6]::bigint[])`,
    );
    expect(rboV1.rows).toEqual([{ CustomerId: 1, HasLoan: true, HasDeposit: true, DebtGroup: 3 }]);

    const rboPaid = await asRole('rboLeader', 'SELECT "ContractId", "PaidPrincipal" FROM public."ContractPaidPrincipal"');
    expect(rboPaid.rows).toEqual([{ ContractId: 1001, PaidPrincipal: '125000' }]);

    for (const who of ['srbo', 'masterAdmin'] as const) {
      const deptV1 = await asRole(
        who,
        `SELECT "CustomerId", "HasLoan", "HasDeposit", "DebtGroup"
         FROM public.customer_portfolio_classification(ARRAY[4]::bigint[])`,
      );
      expect(deptV1.rows).toEqual([{ CustomerId: 4, HasLoan: true, HasDeposit: true, DebtGroup: 4 }]);

      const deptV2 = await asRole(
        who,
        `SELECT "CustomerId", "HasLoan", "HasDeposit", "HasPledge", "DebtGroup"
         FROM public.customer_portfolio_classification_v2(ARRAY[4]::bigint[])`,
      );
      expect(deptV2.rows).toEqual([{ CustomerId: 4, HasLoan: false, HasDeposit: true, HasPledge: true, DebtGroup: 4 }]);

      const paid = await asRole(who, 'SELECT "ContractId" FROM public."ContractPaidPrincipal" ORDER BY "ContractId"');
      expect(paid.rows).toEqual([{ ContractId: 1001 }, { ContractId: 1005 }, { ContractId: 1006 }]);
    }
  });
});

describe.sequential('S9: thu hồi EXECUTE trên public.refresh_all_debt_groups() khỏi PUBLIC, anon, authenticated', () => {
  it('tái hiện lỗ hổng cũ trước migration và xác nhận đã thu hồi hoàn toàn sau migration', async () => {
    expect(refreshAnonBefore).toBe(true);

    const privs = await db.query<{ role: string; ok: boolean }>(`
      SELECT 'anon' AS role, has_function_privilege('anon', 'public.refresh_all_debt_groups()', 'execute') AS ok
      UNION ALL
      SELECT 'authenticated' AS role, has_function_privilege('authenticated', 'public.refresh_all_debt_groups()', 'execute') AS ok
    `);
    expect(privs.rows).toEqual([
      { role: 'anon', ok: false },
      { role: 'authenticated', ok: false },
    ]);

    for (const who of ['anon', 'rbo', 'rboEditor', 'rboNoModules', 'depositOnly', 'srbo', 'masterAdmin'] as const) {
      await expect(asRole(who, 'SELECT public.refresh_all_debt_groups()')).rejects.toMatchObject({ code: '42501' });
    }

    await db.exec('RESET ROLE');
    const refreshed = await db.query<{ n: number }>('SELECT public.refresh_all_debt_groups() AS n');
    expect(refreshed.rows[0].n).toBe(1);
    const group = await db.query<{ DebtGroup: number }>('SELECT "DebtGroup" FROM public."LoanContracts" WHERE "Id" = 1001');
    expect(group.rows[0].DebtGroup).toBe(5);
  });
});
