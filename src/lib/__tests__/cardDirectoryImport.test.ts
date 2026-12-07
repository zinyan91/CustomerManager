// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';

it('lưu theo CARD ID, giữ số NAT, bỏ thẻ đóng và áp dụng quyền theo CIF', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$ SELECT current_setting('test.user_id')::uuid $$;
      CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS
        $$ SELECT right(auth.uid()::text,1)='1' $$;
      CREATE FUNCTION public.can_read_department_reports() RETURNS boolean LANGUAGE sql STABLE AS
        $$ SELECT right(auth.uid()::text,1) IN ('1','2') $$;
      CREATE TABLE "Customers" ("CifKh" text, "FullName" text, "OwnerId" uuid, "MaritalStatus" text);
      GRANT SELECT ON "Customers" TO authenticated;
      INSERT INTO "Customers" VALUES ('000000123','Khách cũ','00000000-0000-0000-0000-000000000003',NULL);
    `);
    await db.exec(readFileSync('supabase/migrations/20261207180000_card_directory_import.sql', 'utf8'));
    async function asUser(suffix: number) {
      await db.exec(`RESET ROLE; SET test.user_id='00000000-0000-0000-0000-00000000000${suffix}'; SET ROLE authenticated`);
    }
    const existing = { cardId: '0001', cif: '000000123', customerName: 'Khách cũ' };
    const newcomer = { cardId: '0002', cif: '000000234', customerName: 'Khách mới' };
    const other = { cardId: '0003', cif: '000000345', customerName: 'Khách khác' };
    async function runImport(rows: object[], closed: string[] = []) {
      return (await db.query('SELECT import_card_directory($1,$2) AS result', [JSON.stringify(rows), closed])).rows;
    }
    const cards = () => db.query('SELECT "CardId","ContractNumber","IsClosed" FROM "CardDirectory" ORDER BY "CardId"');
    await asUser(1);
    expect(await runImport([existing, newcomer, other], ['0003']))
      .toEqual([{ result: { saved: 2, newCustomers: 1, closed: 0 } }]);
    await db.exec(`UPDATE "CardDirectory" SET "ContractNumber"='NAT/2026/123' WHERE "CardId"='0001'`);
    expect(await runImport([existing, newcomer]))
      .toEqual([{ result: { saved: 2, newCustomers: 0, closed: 0 } }]);
    expect((await cards()).rows).toEqual([
      { CardId: '0001', ContractNumber: 'NAT/2026/123', IsClosed: false },
      { CardId: '0002', ContractNumber: null, IsClosed: false },
    ]);
    expect(await runImport([], ['0002'])).toEqual([{ result: { saved: 0, newCustomers: 0, closed: 1 } }]);
    expect(await runImport([newcomer])).toEqual([{ result: { saved: 0, newCustomers: 0, closed: 0 } }]);
    await asUser(2);
    expect(await runImport([other])).toEqual([{ result: { saved: 1, newCustomers: 0, closed: 0 } }]);
    await asUser(3);
    expect((await cards()).rows).toMatchObject([{ CardId: '0001' }]);
    await expect(runImport([existing])).rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.close();
  }
}, 30000);
