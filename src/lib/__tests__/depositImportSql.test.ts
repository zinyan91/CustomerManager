import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('thay chi tiết cùng kỳ và hoàn tác cả hai báo cáo nếu CIF không khớp', async () => {
  const db = new PGlite();
  const migration = (name: string) => readFileSync('supabase/migrations/' + name + '.sql', 'utf8');
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create function public.can_read_department_reports() returns boolean language sql as $$select current_setting('app.admin') = 'yes'$$;
      create table "Customers" ("Id" integer primary key, "CifKh" text);
      insert into "Customers" values (1,'0001');
      create table "BusinessResultSheets" ("Id" text primary key,"Data" jsonb,"Version" bigint,"UpdatedAt" timestamptz);
      grant select,insert,update on "BusinessResultSheets" to authenticated;
      grant select on "Customers" to authenticated;
    `);
    await db.exec(migration('20261207163000_customer_portfolio_classification').split('EXECUTE FUNCTION public.filter_customer_deposit_report();')[0] +
      'EXECUTE FUNCTION public.filter_customer_deposit_report(); COMMIT;');
    await db.exec(migration('20261207170000_customer_deposit_report_accounts'));
    await db.exec(migration('20261217084103_import_deposit_accounts'));
    await db.exec("set role authenticated; set app.admin = 'yes'");
    const save = (version: number | null, account: string, cif = '1') => db.query(
      "select * from save_kqkd_with_deposit_reports('{}', $1, $2)", [version, JSON.stringify([{
        day: '2026-12-15', cifs: [cif], accounts: [{ account, core: account, cif, balance: 100 }],
      }])]);
    await save(null, '01');
    await save(1, '02');
    await expect(save(2, '03', '7')).rejects.toThrow(/CIF/);
    expect((await db.query('select "Account" from "CustomerDepositReportAccounts"')).rows).toEqual([{ Account: '02' }]);
    expect((await db.query('select "Version"::int from "BusinessResultSheets"')).rows).toEqual([{ Version: 2 }]);
    await db.exec("set app.admin = 'no'");
    await expect(save(2, '04')).rejects.toThrow(/quyền/);
  } finally {
    await db.close();
  }
}, 20000);
