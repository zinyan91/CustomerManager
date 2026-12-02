// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const M88 = readFileSync('supabase/migrations/88_bao_cao_thu_no_giai_ngan.sql', 'utf8');
const db = new PGlite();
const uploader = '00000000-0000-0000-0000-000000000001';
const other = '00000000-0000-0000-0000-000000000002';

const asUser = async (id: string, sql: string) => {
  await db.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${id}',false);`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec('RESET ROLE');
  }
};
const setFlag = (name: string, value: string) => db.exec(`SELECT set_config('${name}','${value}',false)`);

const upsert = (period: string, file: string) => `
  INSERT INTO public."DisbursementReports" ("Period","FileName","Rows","RowCount","UploadedBy")
  VALUES ('${period}','${file}','[{"customerCode":"001"}]'::jsonb,1,'${other}')
  ON CONFLICT ("Period") DO UPDATE SET "FileName" = excluded."FileName", "Rows" = excluded."Rows", "RowCount" = excluded."RowCount"
  RETURNING *`;

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${uploader}'),('${other}');
    CREATE FUNCTION public.has_module(text) RETURNS boolean LANGUAGE sql STABLE AS
      $$ SELECT coalesce(current_setting('test.module',true),'yes')<>'no' $$;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS
      $$ SELECT coalesce(current_setting('test.admin',true),'no')='yes' $$;
  `);
  // Chạy 2 lần để kiểm tra chạy lại không lỗi.
  await db.exec(M88);
  await db.exec(M88);
}, 60_000);

afterAll(async () => {
  await db.close();
});

describe.sequential('migration 88 — DisbursementReports', () => {
  it('nạp mới: người nạp ghi ở máy chủ, không theo giá trị gửi lên', async () => {
    const r = await asUser(uploader, upsert('2026-11-30', 'T11.xlsx'));
    expect(r.rows[0]).toMatchObject({ FileName: 'T11.xlsx', RowCount: 1, UploadedBy: uploader });
  });

  it('nạp lại cùng kỳ thì ghi đè, không thêm dòng', async () => {
    await asUser(uploader, upsert('2026-11-30', 'T11-lan2.xlsx'));
    const all = await asUser(other, 'SELECT "FileName" FROM public."DisbursementReports"');
    expect(all.rows).toEqual([{ FileName: 'T11-lan2.xlsx' }]);
  });

  it('không có module Tín dụng/Công cụ thì không xem, không nạp được', async () => {
    await setFlag('test.module', 'no');
    expect((await asUser(uploader, 'SELECT * FROM public."DisbursementReports"')).rows).toHaveLength(0);
    await expect(asUser(uploader, upsert('2026-10-31', 'T10.xlsx'))).rejects.toThrow(/row-level security/);
    await setFlag('test.module', 'yes');
  });

  it('người khác không xóa được kỳ mình không nạp; người nạp và admin thì được', async () => {
    expect((await asUser(other, 'DELETE FROM public."DisbursementReports" RETURNING *')).rows).toHaveLength(0);
    expect((await asUser(uploader, 'DELETE FROM public."DisbursementReports" RETURNING *')).rows).toHaveLength(1);

    await asUser(uploader, upsert('2026-10-31', 'T10.xlsx'));
    await setFlag('test.admin', 'yes');
    expect((await asUser(other, 'DELETE FROM public."DisbursementReports" RETURNING *')).rows).toHaveLength(1);
    await setFlag('test.admin', 'no');
  });

  it('Rows phải là mảng; anon không có quyền', async () => {
    await expect(asUser(uploader, `INSERT INTO public."DisbursementReports" ("Period","FileName","Rows","RowCount")
      VALUES ('2026-09-30','x','{}'::jsonb,0)`)).rejects.toThrow(/check constraint/);
    const grants = await db.query<{ grantee: string }>(
      `SELECT DISTINCT grantee FROM information_schema.role_table_grants
       WHERE table_schema='public' AND table_name='DisbursementReports' ORDER BY grantee`,
    );
    expect(grants.rows.map(g => g.grantee)).not.toContain('anon');
  });
});
