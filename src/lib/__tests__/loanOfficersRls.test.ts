// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const M89 = readFileSync('supabase/migrations/89_can_bo_quan_ly.sql', 'utf8');
const staffPositionMigration = readFileSync('supabase/migrations/20261207173000_loan_officer_staff_positions.sql', 'utf8');
const staffAccountMigration = readFileSync('supabase/migrations/20261207173100_link_staff_directory_accounts.sql','utf8');
const db = new PGlite();
const admin = '00000000-0000-0000-0000-000000000001';
const staff = '00000000-0000-0000-0000-000000000002';

const asUser = async (id: string, sql: string) => {
  await db.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${id}',false);`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec('RESET ROLE');
  }
};
const setFlag = (name: string, value: string) => db.exec(`SELECT set_config('${name}','${value}',false)`);

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE public."UserRoles" ("UserId" uuid PRIMARY KEY REFERENCES auth.users(id));
    INSERT INTO auth.users VALUES ('${admin}'),('${staff}');
    CREATE FUNCTION public.has_module(text) RETURNS boolean LANGUAGE sql STABLE AS
      $$ SELECT coalesce(current_setting('test.module',true),'yes')<>'no' $$;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS
      $$ SELECT coalesce(current_setting('test.admin',true),'no')='yes' $$;
  `);
  await db.exec(M89);
  await db.exec(staffPositionMigration);
  await db.exec(staffAccountMigration);
  await db.exec(readFileSync('supabase/migrations/20261207181000_loan_officer_rbo_titles.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261217094702_staff_work_role.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261226143500_staff_level.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261226165000_rbo_kpi_end.sql', 'utf8'));
  // Chạy lại không lỗi và không ghi đè tên đã sửa.
  await db.exec(`UPDATE public."LoanOfficers" SET "Name"='TEN DA SUA' WHERE "Code"='005331002'`);
  await db.exec(M89);
}, 60_000);

afterAll(async () => {
  await db.close();
});

describe.sequential('migration 89 — LoanOfficers', () => {
  it('nạp sẵn 10 cán bộ; chạy lại giữ tên đã sửa', async () => {
    const r = await asUser(staff, 'SELECT "Code","Name" FROM public."LoanOfficers" ORDER BY "Code"');
    expect(r.rows).toHaveLength(10);
    expect(r.rows).toContainEqual({ Code: '005331002', Name: 'TEN DA SUA' });
    expect(r.rows).toContainEqual({ Code: '003153978', Name: 'VOÒNG NGỌC MAI' });
  });

  it('không có module Tín dụng/Công cụ thì không xem được', async () => {
    await setFlag('test.module', 'no');
    expect((await asUser(staff, 'SELECT * FROM public."LoanOfficers"')).rows).toHaveLength(0);
    await setFlag('test.module', 'yes');
  });

  it('người thường không thêm, sửa, xóa được', async () => {
    await expect(asUser(staff, `INSERT INTO public."LoanOfficers" ("Code","Name") VALUES ('009','X')`)).rejects.toThrow(/row-level security/);
    expect((await asUser(staff, `UPDATE public."LoanOfficers" SET "Name"='X' RETURNING *`)).rows).toHaveLength(0);
    expect((await asUser(staff, 'DELETE FROM public."LoanOfficers" RETURNING *')).rows).toHaveLength(0);
  });

  it('admin thêm được; người sửa ghi ở máy chủ', async () => {
    await setFlag('test.admin', 'yes');
    const r = await asUser(admin, `INSERT INTO public."LoanOfficers" ("Code","Name","UpdatedBy") VALUES ('009','X','${staff}') RETURNING *`);
    expect(r.rows[0]).toMatchObject({ Code: '009', UpdatedBy: admin });
    expect((await asUser(admin, `DELETE FROM public."LoanOfficers" WHERE "Code"='009' RETURNING *`)).rows).toHaveLength(1);
    await setFlag('test.admin', 'no');
  });

  it('ngày ngừng KPI RBO để trống mặc định và phải là đầu tháng', async () => {
    expect((await db.query('SELECT * FROM "LoanOfficers" WHERE "RboKpiEnd" IS NOT NULL')).rows).toHaveLength(0);
    const set = (date: string | null) => db.query('UPDATE "LoanOfficers" SET "RboKpiEnd"=$1 WHERE "Code"=$2 RETURNING "Code"', [date, '005331002']);
    await expect(set('2027-01-02')).rejects.toThrow(/check constraint/);
    expect((await set('2027-01-01')).rows).toHaveLength(1);
    await set(null);
  });

  it('cấp để trống mặc định, giới hạn theo vai trò', async () => {
    expect((await db.query('SELECT * FROM "LoanOfficers" WHERE "StaffLevel" IS NOT NULL')).rows).toHaveLength(0);
    const set = (role: string, level: number | null) => db.query(
      'UPDATE "LoanOfficers" SET "Position"=$1, "StaffLevel"=$2 WHERE "Code"=$3', [role, level, '005331002']);
    for (const [role, max] of [['rbo_staff', 6], ['pfc', 3], ['srbo', 0], ['controller', 0]] as const) {
      for (let i = 1; i <= max; i++) await set(role, i);
      await expect(set(role, max + 1)).rejects.toThrow(/check constraint/);
      await expect(set(role, 0)).rejects.toThrow(/check constraint/);
      await set(role, null);
    }
  });

  it('tên rỗng bị chặn; anon không có quyền', async () => {
    await expect(db.query(`INSERT INTO public."LoanOfficers" ("Code","Name") VALUES ('010','  ')`)).rejects.toThrow(/check constraint/);
    const grants = await db.query<{ grantee: string }>(
      `SELECT DISTINCT grantee FROM information_schema.role_table_grants
       WHERE table_schema='public' AND table_name='LoanOfficers' ORDER BY grantee`,
    );
    expect(grants.rows.map(g => g.grantee)).not.toContain('anon');
  });

  it('mã cán bộ giữ riêng với mã nhân sự và chỉ admin sửa được chức danh', async () => {
    expect((await asUser(staff, `UPDATE public."LoanOfficers" SET "Position"='controller' RETURNING "Code"`)).rows).toEqual([]);
    await setFlag('test.admin', 'yes');
    const r = await asUser(admin, `UPDATE public."LoanOfficers" SET "Position"='controller', "EmployeeCode"='HSO-00-001'
      WHERE "Code"='005331002' RETURNING "Code","Position","EmployeeCode"`);
    expect(r.rows).toEqual([{ Code: '005331002', Position: 'controller', EmployeeCode: 'HSO-00-001' }]);
    await expect(asUser(admin, `UPDATE public."LoanOfficers" SET "Position"='invalid' WHERE "Code"='005331002'`))
      .rejects.toThrow(/check constraint/);
    await setFlag('test.admin', 'no');
  });
});
