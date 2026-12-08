// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';

const admin = '00000000-0000-0000-0000-000000000001';
const srbo = '00000000-0000-0000-0000-000000000002';
const rbo = '00000000-0000-0000-0000-000000000003';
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
    CREATE FUNCTION public.can_read_department_reports() RETURNS boolean LANGUAGE sql STABLE
      AS $$ SELECT auth.uid() = ANY(ARRAY['${admin}', '${srbo}']::uuid[]) $$;
    CREATE TABLE "Customers" ("Id" bigint PRIMARY KEY, "CifKh" text, "OwnerId" uuid);
    CREATE TABLE "DebtGroupReports" ("Period" date PRIMARY KEY, "Rows" jsonb);
    CREATE TABLE "LoanTrackingReports" ("Period" date PRIMARY KEY, "Rows" jsonb);
    CREATE TABLE "LoanContracts" ("CustomerId" bigint, "IsSettled" boolean, "MovedToPledgeLoanId" bigint, "LoanMethod" text);
    CREATE TABLE "CreditContracts" ("CustomerId" bigint, "IsClosed" boolean, "MovedToPledgeLoanId" bigint, "LoanMethod" text);
    CREATE TABLE "DisbursementReports" ("Period" date PRIMARY KEY, "Rows" jsonb);
    CREATE TABLE "PledgeLoans" ("CustomerId" bigint, "IsClosed" boolean);
    CREATE TABLE "SavingsBooks" ("CustomerId" bigint, "IsClosed" boolean);
    CREATE TABLE "BusinessResultSheets" (
      "Id" text PRIMARY KEY, "Data" jsonb, "Version" bigint, "UpdatedAt" timestamptz DEFAULT now()
    );
    GRANT SELECT ON "Customers" TO authenticated;
    ALTER TABLE "Customers" ENABLE ROW LEVEL SECURITY;
    CREATE POLICY customer_read ON "Customers" FOR SELECT TO authenticated
      USING (public.can_read_department_reports() OR "OwnerId"=auth.uid());
    GRANT SELECT, INSERT, UPDATE ON "BusinessResultSheets" TO authenticated;
    INSERT INTO "Customers" VALUES (1,'00123','${rbo}'), (2,'00234',NULL), (3,'00345',NULL),
      (4,'00456','${rbo}'), (5,'567',NULL), (6,'678',NULL);
    INSERT INTO "DebtGroupReports" VALUES
      ('2026-10-31', '[{"customerCode":"00123","cicGroup":5,"totalDebt":100}]'),
      ('2026-11-30', '[{"customerCode":"123","cicGroup":3,"selfGroup":5,"totalDebt":100},{"customerCode":"00123","cicGroup":4,"totalDebt":20},{"customerCode":"234","selfGroup":2,"totalDebt":10},{"customerCode":"678","cicGroup":0,"selfGroup":1,"totalDebt":10}]');
    INSERT INTO "LoanTrackingReports" VALUES
      ('2026-12-07', '[{"customerCode":"345","convertedBalance":12},{"customerCode":"456","convertedBalance":0}]');
    INSERT INTO "LoanContracts" ("CustomerId", "IsSettled", "MovedToPledgeLoanId") VALUES (4,true,NULL), (5,false,1);
    INSERT INTO "CreditContracts" ("CustomerId", "IsClosed", "MovedToPledgeLoanId") VALUES (4,false,NULL), (5,true,NULL), (5,false,1);
    INSERT INTO "DisbursementReports" VALUES
      ('2026-11-30', '[{"customerCode":"00123","loanType":"TDCN_CV_cam_co_STK_VND","closingBalance":60},{"customerCode":"123","loanType":"TDCN CV BO SUNG VLD","closingBalance":40},{"customerCode":"234","loanType":"TDCN CV CAM CO STK VND","closingBalance":10}]');
    INSERT INTO "PledgeLoans" VALUES (3,false), (5,true);
    INSERT INTO "SavingsBooks" VALUES (3,false), (4,true);
  `);
  await db.exec(readFileSync('supabase/migrations/20261207163000_customer_portfolio_classification.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261207163100_save_kqkd_deposit_classification.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261207170000_customer_deposit_report_accounts.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261207183000_classify_customers_with_open_credit_contracts.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261208093548_distinct_customer_pledge_portfolio.sql', 'utf8'));
  await db.exec(`INSERT INTO "CustomerDepositReports" VALUES ('2026-12-05',ARRAY['234']), ('2026-12-06',ARRAY['123']);`);
  await db.exec(`INSERT INTO "CustomerDepositReportAccounts" ("Period","CustomerId","Account","CoreAccount","BalanceVnd")
    VALUES ('2026-12-06',1,'111','111',100), ('2026-12-06',2,'222','222',200);`);
}, 30000);

afterAll(async () => { await db?.close(); });

const query = () => db.query(`
  SELECT "CustomerId","HasLoan","HasDeposit","DebtGroup","DebtPeriod"::text
  FROM customer_portfolio_classification(ARRAY[1,2,3,4,5,6]::bigint[]) ORDER BY "CustomerId"
`);

const v2 = () => db.query(`
  SELECT "CustomerId", "HasLoan", "HasDeposit", "HasPledge"
  FROM customer_portfolio_classification_v2(ARRAY[1,2,3,4,5,6]::bigint[]) ORDER BY "CustomerId"
`);

it('tách cầm cố theo sản phẩm ngân hàng và hồ sơ CRM, giữ khách có cả hai loại khoản vay', async () => {
  await asUser(admin);
  expect((await v2()).rows).toEqual([
    { CustomerId: 1, HasLoan: true, HasDeposit: true, HasPledge: true },
    { CustomerId: 2, HasLoan: false, HasDeposit: false, HasPledge: true },
    { CustomerId: 3, HasLoan: false, HasDeposit: true, HasPledge: true },
    { CustomerId: 4, HasLoan: true, HasDeposit: false, HasPledge: false },
    { CustomerId: 5, HasLoan: false, HasDeposit: false, HasPledge: false },
    { CustomerId: 6, HasLoan: true, HasDeposit: false, HasPledge: false },
  ]);
  await asUser(rbo);
  expect((await v2()).rows).toMatchObject([{ CustomerId: 1 }, { CustomerId: 4 }]);
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(v2()).rejects.toMatchObject({ code: '42501' });
});

it('dùng kỳ mới nhất, ưu tiên CIC, gộp CIF và giữ khách có cả vay lẫn tiền gửi', async () => {
  for (const role of [admin, srbo]) {
    await asUser(role);
    expect((await query()).rows).toEqual([
      { CustomerId: 1, HasLoan: true, HasDeposit: true, DebtGroup: 4, DebtPeriod: '2026-11-30' },
      { CustomerId: 2, HasLoan: true, HasDeposit: false, DebtGroup: 2, DebtPeriod: '2026-11-30' },
      { CustomerId: 3, HasLoan: true, HasDeposit: true, DebtGroup: null, DebtPeriod: null },
      { CustomerId: 4, HasLoan: true, HasDeposit: false, DebtGroup: null, DebtPeriod: null },
      { CustomerId: 5, HasLoan: false, HasDeposit: false, DebtGroup: null, DebtPeriod: null },
      { CustomerId: 6, HasLoan: true, HasDeposit: false, DebtGroup: 1, DebtPeriod: '2026-11-30' },
    ]);
  }
});

it('RBO chỉ lấy phân loại của khách mình quản lý, không đọc hay ghi tệp huy động của phòng', async () => {
  await asUser(rbo);
  expect((await query()).rows).toMatchObject([{ CustomerId: 1 }, { CustomerId: 4 }]);
  expect((await db.query('SELECT * FROM "CustomerDepositReports"')).rows).toEqual([]);
  expect((await db.query('SELECT "Account" FROM "CustomerDepositReportAccounts"')).rows).toEqual([{ Account: '111' }]);
  await expect(db.exec(`UPDATE "CustomerDepositReportAccounts" SET "BalanceVnd"=1`))
    .rejects.toMatchObject({ code: '42501' });
  await expect(db.exec(`INSERT INTO "CustomerDepositReports" VALUES ('2026-12-07',ARRAY['123'])`))
    .rejects.toMatchObject({ code: '42501' });
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(query()).rejects.toMatchObject({ code: '42501' });
  await expect(db.query('SELECT * FROM "CustomerDepositReportAccounts"')).rejects.toMatchObject({ code: '42501' });
});

it('chỉ lưu danh sách tiền gửi khớp CIF cùng lúc với việc lưu bản KQKD đúng phiên bản', async () => {
  await asUser(srbo);
  await db.query('SELECT "Version" FROM save_kqkd_with_deposit_reports($1,$2,$3)',
    ['{"sample":true}', null, '[{"day":"2026-12-08","cifs":["234","999"]}]']);
  expect((await db.query('SELECT "CustomerCifs" FROM "CustomerDepositReports" ORDER BY "Period" DESC LIMIT 1')).rows)
    .toEqual([{ CustomerCifs: ['234'] }]);
  await expect(db.query('SELECT * FROM save_kqkd_with_deposit_reports($1,$2,$3)',
    ['{}', 1, '[{"day":"bad","cifs":["123"]}]'])).rejects.toMatchObject({ code: '22007' });
  expect((await db.query('SELECT "Version" FROM "BusinessResultSheets"')).rows).toEqual([{ Version: 1 }]);
  await expect(db.query('SELECT * FROM save_kqkd_with_deposit_reports($1,$2,$3)',
    ['{}', null, '[{"day":"2026-12-09","cifs":["123"]}]'])).rejects.toMatchObject({ code: '40001' });
});
