// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const readMigration = (file: string) => readFileSync(resolve(process.cwd(), 'supabase/migrations', file), 'utf8');

const P0_MIGRATION = readMigration('20261223194500_p0_security_and_srbo_rls_fixes.sql');
const P1_MIGRATION = readMigration('20261224093000_p1_security_and_data_integrity.sql');

const ID = {
  masterAdmin: '00000000-0000-4000-8000-000000000001',
  masterAdminBanned: '00000000-0000-4000-8000-000000000011',
  srbo: '00000000-0000-4000-8000-000000000002',
  rboA: '00000000-0000-4000-8000-000000000003',
  rboB: '00000000-0000-4000-8000-000000000004',
  rboNoTools: '00000000-0000-4000-8000-000000000005',
  rboNoModules: '00000000-0000-4000-8000-000000000006',
  depositOnly: '00000000-0000-4000-8000-000000000007',
} as const;

const SEVENTEEN_TABLES = [
  'RatePrograms',
  'RateProgramTiers',
  'RateProgramPrepaymentFees',
  'RateProgramFbeCodes',
  'DepositRateAuthorities',
  'RateProgramFeeOptions',
  'RateProgramConditions',
  'CofPrograms',
  'CofStandardRates',
  'CofRateItems',
  'InventoryItems',
  'PurchaseStatements',
  'RetailInvoices',
  'SaleCatalogProfiles',
  'InventoryCategoryTemplates',
  'StatementTemplates',
  'InventoryDebtItems',
] as const;

const PRE_CREATED_EXTRA_TABLES = [
  'DisbursementPayees',
  'OfficialDocuments',
  'Dispatches',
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
] as const;

type Actor = 'anon' | 'service_role' | keyof typeof ID;

let db: PGlite;

async function actAs(who: Actor) {
  await db.exec('RESET ROLE');
  if (who === 'anon' || who === 'service_role') {
    await db.query(`SELECT set_config('request.jwt.claim.sub', '', false)`);
    await db.exec(`SET ROLE ${who}`);
    return;
  }
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [ID[who]]);
  await db.exec('SET ROLE authenticated');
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
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, banned_until timestamptz);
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

    CREATE OR REPLACE FUNCTION public.guard_last_master_admin()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
    AS $$
    BEGIN
      IF OLD."Role" = 'master_admin' AND (TG_OP = 'DELETE' OR NEW."Role" <> 'master_admin') THEN
        IF NOT EXISTS (SELECT 1 FROM public."UserRoles" WHERE "Role" = 'master_admin' AND "UserId" <> OLD."UserId") THEN
          RAISE EXCEPTION 'Không thể hạ quyền hoặc xóa Master Admin cuối cùng.';
        END IF;
      END IF;
      IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER trg_guard_last_master_admin BEFORE UPDATE OR DELETE ON public."UserRoles"
      FOR EACH ROW EXECUTE FUNCTION public.guard_last_master_admin();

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
      "HdtdNumber" text,
      "IsClosed" boolean DEFAULT false,
      "ClosedDate" date,
      "LoanMethod" text
    );
    CREATE TABLE public."LoanContracts" (
      "Id" bigint PRIMARY KEY,
      "CustomerId" bigint REFERENCES public."Customers"("Id"),
      "CreditContractId" bigint REFERENCES public."CreditContracts"("Id"),
      "ContractNumber" text,
      "LoanAmount" numeric,
      "CurrentBalance" numeric,
      "IsSettled" boolean DEFAULT false,
      "SettledDate" date,
      "DebtGroup" integer DEFAULT 1,
      "LoanMethod" text
    );
    CREATE FUNCTION public.can_access_contract(contract_id bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT public.is_admin() OR EXISTS (
        SELECT 1 FROM public."LoanContracts" lc JOIN public."Customers" c ON c."Id" = lc."CustomerId"
        WHERE lc."Id" = contract_id AND c."OwnerId" = auth.uid()
      ) $$;

    CREATE TABLE public."RepaymentSchedules" (
      "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      "ContractId" bigint REFERENCES public."LoanContracts"("Id"),
      "PeriodNumber" integer,
      "DueDate" date,
      "PrincipalAmount" numeric,
      "InterestAmount" numeric,
      "TotalAmount" numeric,
      "IsPaid" boolean DEFAULT false,
      "PaymentDate" date,
      "ActualPaidAmount" numeric,
      "OverdueDays" integer,
      "OverdueInterestAmount" numeric,
      "ActualPaidPrincipal" numeric,
      "ActualPaidInterest" numeric,
      "PrepaidPrincipalAmount" numeric,
      "Note" text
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
    CREATE TABLE public."StorageRepos" ("Kind" text NOT NULL);
    CREATE TABLE public."StorageRepos_backup_20261008" ("Kind" text NOT NULL);
    CREATE TABLE public."SystemConfig" ("Key" text PRIMARY KEY);
    CREATE TABLE public."CustomerTransfers" ("Id" bigint PRIMARY KEY);

    CREATE FUNCTION public.can_access_collateral(col_id integer) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT public.is_admin() OR EXISTS (
        SELECT 1 FROM public."Collaterals" col JOIN public."Customers" c ON c."Id" = col."CustomerId"
        WHERE col."Id" = col_id AND c."OwnerId" = auth.uid()
      ) $$;
    CREATE FUNCTION public.can_access_card_contract(p_card_contract_id bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT EXISTS (
        SELECT 1 FROM public."CardContracts" cc WHERE cc."Id" = p_card_contract_id AND public.can_access_customer(cc."CustomerId")
      ) $$;
    CREATE FUNCTION public.refresh_all_debt_groups() RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$ SELECT 0 $$;
  `);

  for (const tbl of PRE_CREATED_EXTRA_TABLES) {
    if (tbl === 'DisbursementPayees') {
      await db.exec(`
        CREATE TABLE public."DisbursementPayees" ("Id" text PRIMARY KEY, "FullName" text NOT NULL);
        ALTER TABLE public."DisbursementPayees" ENABLE ROW LEVEL SECURITY;
        CREATE POLICY legacy_open_public ON public."DisbursementPayees" FOR ALL TO public USING (true) WITH CHECK (true);
      `);
    } else {
      await db.exec(`
        CREATE TABLE public."${tbl}" ("Id" bigint PRIMARY KEY);
        ALTER TABLE public."${tbl}" ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "${tbl}_select" ON public."${tbl}" FOR SELECT TO authenticated USING (true);
      `);
    }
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
    ALTER TABLE public."StorageRepos" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."StorageRepos_backup_20261008" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."SystemConfig" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public."CustomerTransfers" ENABLE ROW LEVEL SECURITY;

    REVOKE ALL ON public."ContractCollaterals", public."StorageRepos_backup_20261008" FROM PUBLIC, anon, authenticated;

    CREATE POLICY roles_read ON public."UserRoles" FOR SELECT TO authenticated
      USING ("UserId" = auth.uid() OR public.is_admin());
    CREATE POLICY roles_write ON public."UserRoles" FOR ALL TO authenticated
      USING (public.is_master_admin()) WITH CHECK (public.is_master_admin());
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

  for (const file of [
    '43_inventory_and_statements.sql',
    '46_sale_catalog_profiles_sync.sql',
    '47_inventory_and_statement_templates_sync.sql',
    '51_view_goc_da_thu_theo_hop_dong.sql',
    '63_ai_bo_nho_tra_loi.sql',
    '65_user_modules.sql',
    '76_huy_dong_cam_co.sql',
    '80_inventory_debt_items.sql',
    '81_ngay_tat_toan_va_thoi_diem_ghi.sql',
    '82_bao_cao_kqkd.sql',
    '85_blog_posts.sql',
    '86_system_secrets.sql',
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
    '20261020135338_loan_progress_assignee.sql',
  ]) {
    await db.exec(readMigration(file));
  }

  await db.exec(`
    INSERT INTO auth.users (id, email, banned_until) VALUES
      ('${ID.masterAdmin}', 'master@app.local', NULL),
      ('${ID.masterAdminBanned}', 'master2@app.local', '2099-01-01 00:00:00+00'),
      ('${ID.srbo}', 'srbo@app.local', NULL),
      ('${ID.rboA}', 'rboa@app.local', NULL),
      ('${ID.rboB}', 'rbob@app.local', NULL),
      ('${ID.rboNoTools}', 'notools@app.local', NULL),
      ('${ID.rboNoModules}', 'nomod@app.local', NULL),
      ('${ID.depositOnly}', 'gdv@app.local', NULL);

    INSERT INTO public."UserRoles" ("UserId", "Role", "FullName") VALUES
      ('${ID.masterAdmin}', 'master_admin', 'Quản Trị Chính'),
      ('${ID.masterAdminBanned}', 'master_admin', 'Quản Trị Đã Khóa'),
      ('${ID.srbo}', 'user_admin', 'SRBO Phòng'),
      ('${ID.rboA}', 'user', 'Nguyễn Văn A'),
      ('${ID.rboB}', 'user', 'Trần Thị B'),
      ('${ID.rboNoTools}', 'user', 'RBO Tắt Tools'),
      ('${ID.rboNoModules}', 'user', 'RBO Không Module'),
      ('${ID.depositOnly}', 'user', 'GDV Tiền Gửi');
  `);

  for (const file of [
    '20261021071942_username_login.sql',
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

  await db.exec(P0_MIGRATION);

  // Mô phỏng trạng thái trước P1: 17 bảng từng có grant anon và một số bảng cũ thiếu grant tường minh sau mốc 30/10/2026.
  for (const t of [...SEVENTEEN_TABLES, 'DisbursementPayees']) {
    await db.exec(`GRANT SELECT, INSERT, UPDATE, DELETE ON public."${t}" TO anon`);
  }
  await db.exec(`
    REVOKE ALL ON public."Customers", public."LoanContracts", public."RepaymentSchedules",
      public."RatePrograms", public."InventoryItems", public."UserRoles" FROM authenticated, service_role;
    REVOKE ALL ON public."Teams", public."TeamMemberships" FROM service_role;
  `);

  await db.exec(`
    INSERT INTO public."UserModules" ("UserId", "Modules", "DisabledFeatures") VALUES
      ('${ID.rboA}', ARRAY['credit', 'tools', 'dispatch', 'inventory'], '{}'),
      ('${ID.rboB}', ARRAY['credit', 'tools', 'dispatch', 'inventory'], '{}'),
      ('${ID.rboNoTools}', ARRAY['credit', 'dispatch'], '{}'),
      ('${ID.rboNoModules}', '{}', '{}'),
      ('${ID.depositOnly}', ARRAY['deposit'], '{}');

    INSERT INTO public."Customers" ("Id", "CifKh", "FullName", "OwnerId") VALUES
      (1, '00101', 'Khách RBO A', '${ID.rboA}'),
      (2, '00102', 'Khách RBO B', '${ID.rboB}'),
      (3, '00103', 'Khách GDV Cũ', '${ID.depositOnly}');

    INSERT INTO public."LoanOfficers" ("Code", "Name", "Position", "UserId")
    VALUES ('GDV01', 'GDV Tiền Gửi', 'teller_cashier', '${ID.depositOnly}');
    INSERT INTO app_deposits."CustomerAssignments" ("CustomerId", "OfficerCode")
    VALUES (3, 'GDV01');

    INSERT INTO public."CreditContracts" ("Id", "CustomerId", "HdtdNumber", "IsClosed") VALUES
      (10, 1, 'HD-10', false),
      (20, 2, 'HD-20', false);

    INSERT INTO public."LoanContracts" ("Id", "CustomerId", "CreditContractId", "ContractNumber", "LoanAmount", "CurrentBalance", "IsSettled", "DebtGroup", "LoanMethod") VALUES
      (100, 1, 10, 'KUNN-100', 100000000, 100000000, false, 2, 'Cho vay từng lần'),
      (101, 1, 10, 'KUNN-101', 200000000, 200000000, false, 1, 'Cho vay từng lần'),
      (200, 2, 20, 'KUNN-200', 150000000, 150000000, false, 1, 'Cho vay từng lần');

    INSERT INTO public."RepaymentSchedules" (
      "Id", "ContractId", "PeriodNumber", "DueDate", "PrincipalAmount", "InterestAmount", "TotalAmount",
      "IsPaid", "PaymentDate", "ActualPaidAmount", "ActualPaidPrincipal", "ActualPaidInterest", "PrepaidPrincipalAmount"
    ) VALUES
      -- KUNN-100: kỳ 1 đã thu, kỳ 2 chưa thu, kỳ 3 chưa thu, kỳ 4 đã có thu trước một phần
      (1001, 100, 1, '2026-08-01', 25000000, 1000000, 26000000, true, '2026-08-01', 26000000, 25000000, 1000000, 0),
      (1002, 100, 2, '2026-09-01', 25000000, 800000, 25800000, false, NULL, 0, 0, 0, 0),
      (1003, 100, 3, '2026-10-01', 25000000, 600000, 25600000, false, NULL, 0, 0, 0, 0),
      (1004, 100, 4, '2026-11-01', 25000000, 400000, 25400000, false, NULL, 5000000, 5000000, 0, 0),
      -- KUNN-101: test H2 ContractPaidPrincipal (kỳ 1 chỉ thu lãi, IsPaid=true, ActualPaidPrincipal=0, ActualPaidInterest=1200000 -> gốc đã thu phải = 0!)
      (1011, 101, 1, '2026-08-01', 50000000, 1200000, 51200000, true, '2026-08-01', 1200000, 0, 1200000, 0),
      (1012, 101, 2, '2026-09-01', 50000000, 1000000, 51000000, true, '2026-09-01', 51000000, 0, 0, 0),
      (1013, 101, 3, '2026-10-01', 50000000, 800000, 50800000, false, NULL, 10000000, 8000000, 0, 2000000),
      -- KUNN-200 của RBO B
      (2001, 200, 1, '2026-08-01', 150000000, 1500000, 151500000, false, NULL, 0, 0, 0, 0);

    INSERT INTO public."SavingsBooks" ("Id", "CustomerId", "BookNumber", "Amount", "IsClosed") VALUES
      (301, 3, 'STK-301-OPEN', 500000000, false),
      (302, 3, 'STK-302-CLOSED', 400000000, true),
      (303, 3, 'STK-303-PLEDGED', 300000000, false);

    INSERT INTO public."PledgeLoans" ("Id", "CustomerId", "ContractNumber", "Amount", "InterestRate", "DisbursementDate", "DueDate")
    VALUES (401, 3, 'CC-401', 250000000, 6.5, '2026-08-01', '2027-02-01');

    INSERT INTO public."PledgeLoanSavingsBooks" ("Id", "PledgeLoanId", "SavingsBookId", "PrincipalCovered")
    VALUES (501, 401, 303, 250000000);

    INSERT INTO public."InventoryCategoryTemplates" ("Id", "Name", "Items")
    VALUES ('tpl_shared_1', 'Mẫu dùng chung', '[]'::jsonb);
  `);

  await db.exec(P1_MIGRATION);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe.sequential('P1 migration: idempotency', () => {
  it('chạy lại migration P1 lần hai không lỗi', async () => {
    await db.exec('RESET ROLE');
    await expect(db.exec(P1_MIGRATION)).resolves.toBeDefined();
  });
});

describe.sequential('H1: RPC apply_early_settlement nguyên tử & an toàn', () => {
  it('từ chối anon, RBO khác chủ sở hữu, SRBO, và từ chối xóa kỳ đã phát sinh thanh toán (rollback nguyên tử)', async () => {
    await expect(
      asRole('anon', `SELECT public.apply_early_settlement(100, '2026-08-15', NULL, ARRAY[]::bigint[])`),
    ).rejects.toMatchObject({ code: '42501' });

    await expect(
      asRole('rboB', `SELECT public.apply_early_settlement(100, '2026-08-15', NULL, ARRAY[1003]::bigint[])`),
    ).rejects.toMatchObject({ code: '42501' });

    await expect(
      asRole('srbo', `SELECT public.apply_early_settlement(100, '2026-08-15', NULL, ARRAY[1003]::bigint[])`),
    ).rejects.toMatchObject({ code: '42501' });

    // Cố xóa kỳ 1004 (đã thu 5tr) cùng kỳ 1003 (chưa thu) -> phải từ chối và KHÔNG xóa kỳ 1003, KHÔNG tất toán KUNN-100.
    await expect(
      asRole(
        'rboA',
        `SELECT public.apply_early_settlement(100, '2026-08-15', $1::jsonb, ARRAY[1003, 1004]::bigint[])`,
        [JSON.stringify({ Id: 1002, PeriodNumber: 2, DueDate: '2026-08-15', PaymentDate: '2026-08-15', PrincipalAmount: 70000000, ActualPaidPrincipal: 70000000, InterestAmount: 500000, ActualPaidInterest: 500000, TotalAmount: 70500000, ActualPaidAmount: 70500000, IsPaid: true })],
      ),
    ).rejects.toMatchObject({ code: '22023' });

    const stillOpen = await db.query<{ IsSettled: boolean; DebtGroup: number; cnt: number }>(
      `SELECT l."IsSettled", l."DebtGroup", (SELECT count(*)::int FROM public."RepaymentSchedules" s WHERE s."ContractId" = 100) AS cnt
       FROM public."LoanContracts" l WHERE l."Id" = 100`,
    );
    expect(stillOpen.rows[0]).toEqual({ IsSettled: false, DebtGroup: 2, cnt: 4 });
  });

  it('tất toán nguyên tử thành công: xóa kỳ tương lai chưa thu, cập nhật kỳ chốt, đưa KUNN về IsSettled=true/Balance=0/DebtGroup=1', async () => {
    await asRole(
      'rboA',
      `SELECT public.apply_early_settlement(100, '2026-08-15', $1::jsonb, ARRAY[1003]::bigint[])`,
      [
        JSON.stringify({
          Id: 1002,
          ContractId: 100,
          PeriodNumber: 2,
          DueDate: '2026-08-15',
          PaymentDate: '2026-08-15',
          PrincipalAmount: 70000000,
          ActualPaidPrincipal: 70000000,
          InterestAmount: 500000,
          ActualPaidInterest: 500000,
          OverdueDays: 0,
          OverdueInterestAmount: 0,
          PrepaidPrincipalAmount: 0,
          TotalAmount: 70500000,
          ActualPaidAmount: 70500000,
          IsPaid: true,
          Note: 'Tất toán trước hạn ngày 15/08/2026',
        }),
      ],
    );

    const loan = await db.query<{ IsSettled: boolean; CurrentBalance: string; SettledDate: string; DebtGroup: number; hasAt: boolean }>(
      `SELECT "IsSettled", "CurrentBalance"::text, "SettledDate"::text, "DebtGroup", "SettledAt" IS NOT NULL AS "hasAt"
       FROM public."LoanContracts" WHERE "Id" = 100`,
    );
    expect(loan.rows[0]).toEqual({
      IsSettled: true,
      CurrentBalance: '0',
      SettledDate: '2026-08-15',
      DebtGroup: 1,
      hasAt: true,
    });

    const scheds = await db.query<{ Id: number; IsPaid: boolean; ActualPaidPrincipal: string }>(
      `SELECT "Id", "IsPaid", "ActualPaidPrincipal"::text FROM public."RepaymentSchedules" WHERE "ContractId" = 100 ORDER BY "Id"`,
    );
    expect(scheds.rows).toEqual([
      { Id: 1001, IsPaid: true, ActualPaidPrincipal: '25000000' },
      { Id: 1002, IsPaid: true, ActualPaidPrincipal: '70000000' },
      { Id: 1004, IsPaid: false, ActualPaidPrincipal: '5000000' },
    ]);

    // Chặn tất toán lần 2 trên cùng khế ước đã tất toán
    await expect(
      asRole('rboA', `SELECT public.apply_early_settlement(100, '2026-08-16', NULL, ARRAY[]::bigint[])`),
    ).rejects.toMatchObject({ code: '22023' });
  });

  it('hỗ trợ chèn mới kỳ tất toán khi p_settled_row có Id = 0', async () => {
    await db.exec(`
      INSERT INTO public."LoanContracts" ("Id", "CustomerId", "CreditContractId", "ContractNumber", "LoanAmount", "CurrentBalance", "IsSettled", "DebtGroup", "LoanMethod")
      VALUES (102, 1, 10, 'KUNN-102', 50000000, 50000000, false, 1, 'Cho vay từng lần');
    `);
    await asRole(
      'rboA',
      `SELECT public.apply_early_settlement(102, '2026-08-20', $1::jsonb, ARRAY[]::bigint[])`,
      [
        JSON.stringify({
          Id: 0,
          ContractId: 102,
          PeriodNumber: 1,
          DueDate: '2026-08-20',
          PaymentDate: '2026-08-20',
          PrincipalAmount: 50000000,
          ActualPaidPrincipal: 50000000,
          InterestAmount: 200000,
          ActualPaidInterest: 200000,
          TotalAmount: 50200000,
          ActualPaidAmount: 50200000,
          IsPaid: true,
        }),
      ],
    );
    const rows = await db.query<{ PeriodNumber: number; ActualPaidPrincipal: string }>(
      `SELECT "PeriodNumber", "ActualPaidPrincipal"::text FROM public."RepaymentSchedules" WHERE "ContractId" = 102`,
    );
    expect(rows.rows).toEqual([{ PeriodNumber: 1, ActualPaidPrincipal: '50000000' }]);
  });
});

describe.sequential('H2: View ContractPaidPrincipal khớp paidPrincipalOf và giữ chốt P0', () => {
  it('kỳ IsPaid=true nhưng chỉ thu lãi (ActualPaidInterest > 0, ActualPaidPrincipal = 0) KHÔNG cộng PrincipalAmount', async () => {
    const res = await asRole<{ ContractId: number; PaidPrincipal: string }>(
      'rboA',
      `SELECT "ContractId", "PaidPrincipal"::text FROM public."ContractPaidPrincipal" WHERE "ContractId" = 101`,
    );
    // Kỳ 1011: 0 (chỉ thu lãi) + Kỳ 1012: 50,000,000 (IsPaid=true & ActualPaidInterest=0) + Kỳ 1013: 8,000,000 + 2,000,000 = 60,000,000
    expect(res.rows).toEqual([{ ContractId: 101, PaidPrincipal: '60000000' }]);

    expect((await asRole('rboNoModules', `SELECT * FROM public."ContractPaidPrincipal"`)).rows).toEqual([]);
    expect((await asRole('depositOnly', `SELECT * FROM public."ContractPaidPrincipal"`)).rows).toEqual([]);
    await expect(asRole('anon', `SELECT * FROM public."ContractPaidPrincipal"`)).rejects.toMatchObject({ code: '42501' });
  });
});

describe.sequential('M3: Trigger khóa SettledAt / ClosedAt / PaidRecordedAt & CurrentBalance', () => {
  it('chặn giả mạo SettledAt và CurrentBalance trên LoanContracts khi PATCH không kèm IsSettled hoặc INSERT chưa tất toán', async () => {
    const before = await db.query<{ SettledAt: string }>(`SELECT "SettledAt"::text FROM public."LoanContracts" WHERE "Id" = 100`);

    await asRole(
      'rboA',
      `UPDATE public."LoanContracts" SET "SettledAt" = '2020-01-01T00:00:00Z', "CurrentBalance" = 99999999 WHERE "Id" = 100`,
    );
    const after = await db.query<{ SettledAt: string; CurrentBalance: string }>(
      `SELECT "SettledAt"::text, "CurrentBalance"::text FROM public."LoanContracts" WHERE "Id" = 100`,
    );
    expect(after.rows[0].SettledAt).toBe(before.rows[0].SettledAt);
    expect(after.rows[0].CurrentBalance).toBe('0');

    await asRole(
      'rboA',
      `INSERT INTO public."LoanContracts" ("Id", "CustomerId", "CreditContractId", "ContractNumber", "LoanAmount", "CurrentBalance", "IsSettled", "SettledAt")
       VALUES (103, 1, 10, 'KUNN-103', 10000000, 10000000, false, '2020-01-01T00:00:00Z')`,
    );
    const inserted = await db.query<{ SettledAt: string | null }>(`SELECT "SettledAt" FROM public."LoanContracts" WHERE "Id" = 103`);
    expect(inserted.rows[0].SettledAt).toBeNull();
  });

  it('chặn giả mạo ClosedAt trên CreditContracts và PaidRecordedAt trên RepaymentSchedules', async () => {
    await asRole('rboA', `UPDATE public."CreditContracts" SET "IsClosed" = true WHERE "Id" = 10`);
    const closedBefore = await db.query<{ ClosedAt: string }>(`SELECT "ClosedAt"::text FROM public."CreditContracts" WHERE "Id" = 10`);
    await asRole('rboA', `UPDATE public."CreditContracts" SET "ClosedAt" = NULL WHERE "Id" = 10`);
    const closedAfter = await db.query<{ ClosedAt: string }>(`SELECT "ClosedAt"::text FROM public."CreditContracts" WHERE "Id" = 10`);
    expect(closedAfter.rows[0].ClosedAt).toBe(closedBefore.rows[0].ClosedAt);

    await asRole('rboA', `UPDATE public."RepaymentSchedules" SET "IsPaid" = true WHERE "Id" = 1004`);
    const paidBefore = await db.query<{ PaidRecordedAt: string }>(`SELECT "PaidRecordedAt"::text FROM public."RepaymentSchedules" WHERE "Id" = 1004`);
    await asRole('rboA', `UPDATE public."RepaymentSchedules" SET "PaidRecordedAt" = '2020-01-01T00:00:00Z' WHERE "Id" = 1004`);
    const paidAfter = await db.query<{ PaidRecordedAt: string }>(`SELECT "PaidRecordedAt"::text FROM public."RepaymentSchedules" WHERE "Id" = 1004`);
    expect(paidAfter.rows[0].PaidRecordedAt).toBe(paidBefore.rows[0].PaidRecordedAt);
  });
});

describe.sequential('M4: Rate-limit username-login theo IP và username, không DoS toàn cục', () => {
  it('vượt 30 lượt từ IP tấn công chỉ khóa IP đó; IP khác vẫn đăng nhập bình thường, username vẫn chặn sau 10 lượt', async () => {
    for (let i = 1; i <= 30; i++) {
      const ok = (
        await asRole<{ ok: boolean }>('service_role', `SELECT public.consume_username_login_attempt($1, $2) AS ok`, [
          `spray_${i}`,
          '203.0.113.1',
        ])
      ).rows[0].ok;
      expect(ok).toBe(true);
    }

    // Lượt 31 từ IP tấn công bị chặn
    expect(
      (await asRole<{ ok: boolean }>('service_role', `SELECT public.consume_username_login_attempt('spray_31', '203.0.113.1') AS ok`)).rows[0].ok,
    ).toBe(false);

    // Người dùng hợp lệ từ IP khác vẫn đăng nhập được (không DoS toàn cục)
    expect(
      (await asRole<{ ok: boolean }>('service_role', `SELECT public.consume_username_login_attempt('rboa', '198.51.100.5') AS ok`)).rows[0].ok,
    ).toBe(true);

    // Thử 10 lần cho cùng 1 username từ nhiều IP khác nhau -> lần 11 bị chặn
    for (let i = 1; i <= 10; i++) {
      expect(
        (await asRole<{ ok: boolean }>('service_role', `SELECT public.consume_username_login_attempt('target_user', $1) AS ok`, [`198.51.100.${20 + i}`])).rows[0].ok,
      ).toBe(true);
    }
    expect(
      (await asRole<{ ok: boolean }>('service_role', `SELECT public.consume_username_login_attempt('TARGET_USER', '198.51.100.99') AS ok`)).rows[0].ok,
    ).toBe(false);

    // Tương thích ngược gọi 1 tham số
    expect(
      (await asRole<{ ok: boolean }>('service_role', `SELECT public.consume_username_login_attempt('legacy_caller') AS ok`)).rows[0].ok,
    ).toBe(true);

    // anon / authenticated không được gọi hàm
    await expect(asRole('anon', `SELECT public.consume_username_login_attempt('rboa', '1.1.1.1')`)).rejects.toMatchObject({ code: '42501' });
    await expect(asRole('rboA', `SELECT public.consume_username_login_attempt('rboa', '1.1.1.1')`)).rejects.toMatchObject({ code: '42501' });
  });
});

describe.sequential('M5: Thu hồi EXECUTE khỏi PUBLIC/anon và chống dò user_is_master_admin', () => {
  it('anon bị thu hồi EXECUTE trên toàn bộ hàm helper; RBO không dò được UUID master_admin nhưng RLS authenticated vẫn chạy', async () => {
    const fns = [
      'public.user_is_master_admin(uuid)',
      'public.is_admin()',
      'public.is_master_admin()',
      'public.can_access_customer(bigint)',
      'public.can_access_contract(bigint)',
      'public.has_module(text)',
      'public.can_read_department_reports()',
      'public.can_use_report_center()',
      'public.can_edit_business_result()',
      'public.can_use_workspace_feature(text)',
    ];
    for (const fn of fns) {
      const priv = await db.query<{ anon_ok: boolean; auth_ok: boolean }>(
        `SELECT has_function_privilege('anon', $1, 'execute') AS anon_ok,
                has_function_privilege('authenticated', $1, 'execute') AS auth_ok`,
        [fn],
      );
      expect(priv.rows[0], fn).toEqual({ anon_ok: false, auth_ok: true });
    }

    // RBO gọi user_is_master_admin với UUID masterAdmin -> trả false (không lộ danh sách master_admin)
    expect(
      (await asRole<{ ok: boolean }>('rboA', `SELECT public.user_is_master_admin($1) AS ok`, [ID.masterAdmin])).rows[0].ok,
    ).toBe(false);
    // Master Admin vẫn gọi được đúng để RLS usermodules_write hoạt động
    expect(
      (await asRole<{ ok: boolean }>('masterAdmin', `SELECT public.user_is_master_admin($1) AS ok`, [ID.masterAdmin])).rows[0].ok,
    ).toBe(true);
  });
});

describe.sequential('M6: trg_guard_last_master_admin loại master_admin đang bị ban', () => {
  it('chặn hạ quyền/xóa master_admin duy nhất còn hoạt động khi master_admin còn lại đang bị ban', async () => {
    await expect(
      db.exec(`RESET ROLE; UPDATE public."UserRoles" SET "Role" = 'user' WHERE "UserId" = '${ID.masterAdmin}'`),
    ).rejects.toThrow(/Master Admin cuối cùng/);

    await expect(
      db.exec(`RESET ROLE; DELETE FROM public."UserRoles" WHERE "UserId" = '${ID.masterAdmin}'`),
    ).rejects.toThrow(/Master Admin cuối cùng/);

    // Bỏ khóa masterAdminBanned -> lúc này còn 2 master_admin hoạt động, cho phép hạ quyền rồi khôi phục lại
    await db.exec(`RESET ROLE; UPDATE auth.users SET banned_until = NULL WHERE id = '${ID.masterAdminBanned}'`);
    try {
      await expect(
        db.exec(`UPDATE public."UserRoles" SET "Role" = 'user' WHERE "UserId" = '${ID.masterAdminBanned}'`),
      ).resolves.toBeDefined();
    } finally {
      await db.exec(`
        UPDATE public."UserRoles" SET "Role" = 'master_admin' WHERE "UserId" = '${ID.masterAdminBanned}';
        UPDATE auth.users SET banned_until = '2099-01-01 00:00:00+00' WHERE id = '${ID.masterAdminBanned}';
      `);
    }
  });
});

describe.sequential('M7: AiAnswerCache, BlogPosts và InventoryCategoryTemplates', () => {
  it('AiAnswerCache: RBO B không ghi đè được câu trả lời của RBO A; CreatedBy không bị giả mạo trên UPDATE', async () => {
    await asRole(
      'rboA',
      `INSERT INTO public."AiAnswerCache" ("QuestionKey", "Question", "Answer", "DocRefs", "Model")
       VALUES ('lai suat', 'Lãi suất?', 'Trả lời gốc A', '[]'::jsonb, 'gemini')`,
    );

    const hijack = await asRole(
      'rboB',
      `UPDATE public."AiAnswerCache" SET "Answer" = 'Đầu độc', "CreatedBy" = $1 WHERE "QuestionKey" = 'lai suat' RETURNING "Id"`,
      [ID.rboB],
    );
    expect(hijack.rows).toEqual([]);

    const ownUpd = await asRole<{ CreatedBy: string; Answer: string }>(
      'rboA',
      `UPDATE public."AiAnswerCache" SET "Answer" = 'Cập nhật hợp lệ', "CreatedBy" = $1 WHERE "QuestionKey" = 'lai suat' RETURNING "CreatedBy", "Answer"`,
      [ID.rboB],
    );
    expect(ownUpd.rows).toEqual([{ CreatedBy: ID.rboA, Answer: 'Cập nhật hợp lệ' }]);

    const adminUpd = await asRole<{ CreatedBy: string; Answer: string }>(
      'masterAdmin',
      `UPDATE public."AiAnswerCache" SET "Answer" = 'Admin chỉnh' WHERE "QuestionKey" = 'lai suat' RETURNING "CreatedBy", "Answer"`,
    );
    expect(adminUpd.rows).toEqual([{ CreatedBy: ID.rboA, Answer: 'Admin chỉnh' }]);
  });

  it('BlogPosts: chặn tài khoản tắt module tools, chặn RBO ghim bài hoặc giả mạo AuthorId/AuthorName/CreatedAt', async () => {
    expect((await asRole('rboNoTools', `SELECT * FROM public."BlogPosts"`)).rows).toEqual([]);

    await expect(
      asRole(
        'rboA',
        `INSERT INTO public."BlogPosts" ("Slug", "Title", "Content", "IsPinned") VALUES ('pin-hack', 'Hack', 'Nội dung', true)`,
      ),
    ).rejects.toMatchObject({ code: '42501' });

    const created = await asRole<{ Id: string; AuthorId: string; AuthorName: string; IsPinned: boolean; CreatedAt: string }>(
      'rboA',
      `INSERT INTO public."BlogPosts" ("Slug", "Title", "Content", "IsPinned", "AuthorId", "AuthorName", "CreatedAt")
       VALUES ('bai-rbo-a', 'Bài A', 'Nội dung', false, $1, 'Giám đốc giả', '2020-01-01T00:00:00Z')
       RETURNING "Id", "AuthorId", "AuthorName", "IsPinned", "CreatedAt"::text`,
      [ID.masterAdmin],
    );
    expect(created.rows[0].AuthorId).toBe(ID.rboA);
    expect(created.rows[0].AuthorName).toBe('Nguyễn Văn A');
    expect(created.rows[0].IsPinned).toBe(false);
    expect(created.rows[0].CreatedAt.startsWith('2020-')).toBe(false);

    const postId = created.rows[0].Id;
    await expect(
      asRole('rboA', `UPDATE public."BlogPosts" SET "IsPinned" = true WHERE "Id" = $1`, [postId]),
    ).rejects.toMatchObject({ code: '42501' });

    const updated = await asRole<{ AuthorName: string; CreatedAt: string }>(
      'rboA',
      `UPDATE public."BlogPosts" SET "Title" = 'Bài A sửa', "AuthorName" = 'Giả mạo', "CreatedAt" = '2020-01-01T00:00:00Z'
       WHERE "Id" = $1 RETURNING "AuthorName", "CreatedAt"::text`,
      [postId],
    );
    expect(updated.rows[0]).toEqual({ AuthorName: 'Nguyễn Văn A', CreatedAt: created.rows[0].CreatedAt });

    const pinned = await asRole<{ IsPinned: boolean }>(
      'masterAdmin',
      `UPDATE public."BlogPosts" SET "IsPinned" = true WHERE "Id" = $1 RETURNING "IsPinned"`,
      [postId],
    );
    expect(pinned.rows[0].IsPinned).toBe(true);
  });

  it('InventoryCategoryTemplates: chỉ Admin xóa được mẫu dùng chung; PurchaseStatements & RetailInvoices có đủ cột bổ sung', async () => {
    const rboDel = await asRole('rboA', `DELETE FROM public."InventoryCategoryTemplates" WHERE "Id" = 'tpl_shared_1' RETURNING "Id"`);
    expect(rboDel.rows).toEqual([]);

    const adminDel = await asRole('masterAdmin', `DELETE FROM public."InventoryCategoryTemplates" WHERE "Id" = 'tpl_shared_1' RETURNING "Id"`);
    expect(adminDel.rows).toEqual([{ Id: 'tpl_shared_1' }]);

    await expect(
      asRole(
        'rboA',
        `INSERT INTO public."PurchaseStatements" ("Id", "SellerName", "StatementDate", "BuyerAddress", "BankAccNo", "BankName", "BankBranch", "BankOwner", "CustomStkText")
         VALUES ('ps-1', 'Người bán', '2026-08-01', '123 Đường A', '0123', 'Vietbank', 'CN HCM', 'Chủ TK', 'STK phụ')`,
      ),
    ).resolves.toBeDefined();
    await expect(
      asRole(
        'rboA',
        `INSERT INTO public."RetailInvoices" ("Id", "InvoiceNo", "InvoiceDate", "CustomerName", "ShopName")
         VALUES ('ri-1', 'HD-01', '2026-08-01', 'Khách lẻ', 'Cửa hàng A')`,
      ),
    ).resolves.toBeDefined();
  });
});

describe.sequential('M8: guard_assigned_book_edit chặn deposit-only trùng Customers.OwnerId cũ', () => {
  it('deposit-only trùng OwnerId khách hàng vẫn bị chặn sửa sổ đã tất toán, sổ đang cầm cố và đóng sổ mở', async () => {
    // Sổ mở chưa cầm cố (301): sửa ghi chú được, nhưng không được đóng sổ
    const okEdit = await asRole<{ Note: string }>(
      'depositOnly',
      `UPDATE public."SavingsBooks" SET "Note" = 'GDV cập nhật' WHERE "Id" = 301 RETURNING "Note"`,
    );
    expect(okEdit.rows).toEqual([{ Note: 'GDV cập nhật' }]);

    await expect(
      asRole('depositOnly', `UPDATE public."SavingsBooks" SET "IsClosed" = true WHERE "Id" = 301`),
    ).rejects.toMatchObject({ code: '42501' });

    // Sổ đã tất toán (302): bị chặn sửa
    await expect(
      asRole('depositOnly', `UPDATE public."SavingsBooks" SET "Note" = 'Sửa sổ đóng' WHERE "Id" = 302`),
    ).rejects.toMatchObject({ code: '42501' });

    // Sổ đang cầm cố (303): bị chặn sửa
    await expect(
      asRole('depositOnly', `UPDATE public."SavingsBooks" SET "Note" = 'Sửa sổ cầm cố' WHERE "Id" = 303`),
    ).rejects.toMatchObject({ code: '42501' });
  });
});

describe.sequential('M9: DisbursementPayees, REVOKE anon 17 bảng, TO authenticated và GRANT bảng cũ', () => {
  it('thu hồi sạch quyền anon trên 17 bảng + DisbursementPayees và không còn policy TO public ở 43/46/47/DisbursementPayees', async () => {
    for (const t of [...SEVENTEEN_TABLES, 'DisbursementPayees']) {
      const anonPriv = await db.query<{ sel: boolean; ins: boolean }>(
        `SELECT has_table_privilege('anon', $1, 'SELECT') AS sel,
                has_table_privilege('anon', $1, 'INSERT') AS ins`,
        [`public."${t}"`],
      );
      expect(anonPriv.rows[0], t).toEqual({ sel: false, ins: false });
    }

    const publicPolicies = await db.query<{ tablename: string; policyname: string }>(
      `SELECT tablename, policyname FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename IN ('InventoryItems','PurchaseStatements','RetailInvoices','SaleCatalogProfiles','InventoryCategoryTemplates','StatementTemplates','DisbursementPayees')
         AND ('public' = ANY(roles) OR 'anon' = ANY(roles))
         AND permissive = 'PERMISSIVE'`,
    );
    expect(publicPolicies.rows).toEqual([]);
  });

  it('cấp GRANT tường minh cho bảng nghiệp vụ cũ và giữ khóa kín các bảng nhạy cảm/backup/WPF', async () => {
    for (const t of ['Customers', 'LoanContracts', 'RepaymentSchedules', 'RatePrograms', 'InventoryItems', 'UserRoles', 'DisbursementPayees']) {
      const priv = await db.query<{ auth: boolean; svc: boolean }>(
        `SELECT has_table_privilege('authenticated', $1, 'SELECT') AS auth,
                has_table_privilege('service_role', $1, 'SELECT') AS svc`,
        [`public."${t}"`],
      );
      expect(priv.rows[0], t).toEqual({ auth: true, svc: true });
    }

    for (const t of ['Teams', 'TeamMemberships']) {
      const svc = await db.query<{ ok: boolean }>(`SELECT has_table_privilege('service_role', $1, 'SELECT') AS ok`, [`public."${t}"`]);
      expect(svc.rows[0].ok, t).toBe(true);
    }

    // Bảng nhạy cảm / sao lưu / WPF không được cấp cho authenticated hay anon
    for (const locked of ['SystemSecrets', 'StorageRepos_backup_20261008', 'LoanContracts_backup_20261110', 'CreditContracts_backup_20261110', 'ContractCollaterals']) {
      const priv = await db.query<{ auth: boolean; anon: boolean }>(
        `SELECT has_table_privilege('authenticated', $1, 'SELECT') AS auth,
                has_table_privilege('anon', $1, 'SELECT') AS anon`,
        [`public."${locked}"`],
      );
      expect(priv.rows[0], locked).toEqual({ auth: false, anon: false });
    }
  });

  it('DisbursementPayees được tạo đủ cột chuẩn disbursementDb.ts trên DB sạch chưa từng có bảng này', async () => {
    const fresh = new PGlite();
    try {
      await fresh.exec(`
        CREATE ROLE anon NOLOGIN;
        CREATE ROLE authenticated NOLOGIN;
        CREATE ROLE service_role NOLOGIN;
        CREATE SCHEMA auth;
        CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, banned_until timestamptz);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        CREATE TABLE public."UserRoles" ("UserId" uuid PRIMARY KEY, "Role" text NOT NULL, "FullName" text);
        CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
        CREATE FUNCTION public.is_srbo() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
        CREATE FUNCTION public.has_module(text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
        CREATE FUNCTION public.can_access_contract(bigint) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
        CREATE FUNCTION public.can_access_customer(bigint) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
        CREATE SCHEMA app_auth;
        CREATE TABLE app_auth.login_attempts (key text PRIMARY KEY, window_start timestamptz NOT NULL, attempts integer NOT NULL);
        CREATE SCHEMA app_deposits;
        CREATE FUNCTION app_deposits.only_deposits() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
        CREATE FUNCTION public.assigned_deposit_customers() RETURNS TABLE ("Id" bigint) LANGUAGE sql STABLE AS $$ SELECT 1::bigint WHERE false $$;
        CREATE TABLE public."LoanContracts" ("Id" bigint PRIMARY KEY, "CurrentBalance" numeric, "IsSettled" boolean, "SettledDate" date, "SettledAt" timestamptz, "DebtGroup" integer);
        CREATE TABLE public."CreditContracts" ("Id" bigint PRIMARY KEY, "IsClosed" boolean, "ClosedDate" date, "ClosedAt" timestamptz);
        CREATE TABLE public."RepaymentSchedules" ("Id" bigint PRIMARY KEY, "ContractId" bigint, "PrincipalAmount" numeric, "ActualPaidPrincipal" numeric, "PrepaidPrincipalAmount" numeric, "ActualPaidInterest" numeric, "ActualPaidAmount" numeric, "IsPaid" boolean, "PaidRecordedAt" timestamptz);
        CREATE TABLE public."AiAnswerCache" ("Id" bigint PRIMARY KEY, "CreatedBy" uuid, "CreatedAt" timestamptz, "UpdatedAt" timestamptz);
        CREATE TABLE public."BlogPosts" ("Id" uuid PRIMARY KEY, "IsPinned" boolean, "AuthorId" uuid, "AuthorName" text, "CreatedAt" timestamptz, "UpdatedAt" timestamptz);
        CREATE TABLE public."PurchaseStatements" ("Id" text PRIMARY KEY);
        CREATE TABLE public."RetailInvoices" ("Id" text PRIMARY KEY);
        CREATE TABLE public."InventoryCategoryTemplates" ("Id" text PRIMARY KEY);
        CREATE TABLE public."InventoryItems" ("Id" text PRIMARY KEY);
        CREATE TABLE public."SaleCatalogProfiles" ("Id" text PRIMARY KEY);
        CREATE TABLE public."StatementTemplates" ("Id" text PRIMARY KEY);
        CREATE TABLE public."PledgeLoanSavingsBooks" ("SavingsBookId" bigint, "ReleasedDate" date);
        CREATE TABLE public."SavingsBooks" ("Id" bigint PRIMARY KEY, "CustomerId" bigint, "IsClosed" boolean, "MovedFromCollateralId" bigint);
      `);
      await fresh.exec(P1_MIGRATION);
      const cols = await fresh.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'DisbursementPayees'
         ORDER BY ordinal_position`,
      );
      expect(cols.rows.map((r) => r.column_name)).toEqual([
        'Id',
        'FullName',
        'NationalId',
        'IdCardIssueDate',
        'IdCardIssuePlace',
        'AccountNumber',
        'BankName',
        'BankBranch',
        'BankAccounts',
        'CreatedAt',
        'UpdatedAt',
      ]);
    } finally {
      await fresh.close();
    }
  });
});
