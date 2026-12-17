import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('chỉ cho tài khoản đọc và sửa lựa chọn của chính mình', async () => {
  const db = new PGlite();
  const a = '00000000-0000-0000-0000-000000000001';
  const b = '00000000-0000-0000-0000-000000000002';
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users values ('${a}'), ('${b}');
      create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
      grant usage on schema auth to authenticated;
    `);
    await db.exec(readFileSync('supabase/migrations/20261217081939_income_visibility.sql', 'utf8'));
    await db.exec(`set role authenticated; set app.uid = '${a}';
      insert into "IncomeVisibility" values ('${a}', '{column:1}');
      insert into "IncomeVisibility" values ('${a}', '{column:2}') on conflict ("UserId") do update set "Hidden" = excluded."Hidden";
      set app.uid = '${b}';`);
    expect((await db.query('select * from "IncomeVisibility"')).rows).toEqual([]);
    expect((await db.query('update "IncomeVisibility" set "Hidden" = array[]::text[] returning *')).rows).toEqual([]);
    await expect(db.query(`insert into "IncomeVisibility" values ('${a}', '{}')`)).rejects.toThrow(/row-level security/);
    await db.exec(`set app.uid = '${a}'`);
    expect((await db.query('select "Hidden" from "IncomeVisibility"')).rows).toEqual([{ Hidden: ['column:2'] }]);
    await db.exec('set role anon');
    await expect(db.query('select * from "IncomeVisibility"')).rejects.toThrow(/permission denied/);
  } finally {
    await db.close();
  }
}, 20000);
