// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const M85 = readFileSync(resolve(process.cwd(), 'supabase/migrations/85_blog_posts.sql'), 'utf8');

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
  `);
  // Chạy 2 lần liên tiếp để kiểm tra idempotent.
  await db.exec(M85);
  await db.exec(M85);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe('migration 85 — BlogPosts', () => {
  it('tạo bảng, cấp GRANT cho authenticated/service_role và seed đúng 1 bài đối soát QĐ 192 không trùng', async () => {
    const r = await db.query<{ Slug: string; IsPinned: boolean; Category: string }>(
      'SELECT "Slug", "IsPinned", "Category" FROM public."BlogPosts"',
    );
    expect(r.rows).toEqual([
      {
        Slug: 'doi-soat-quy-che-bao-dam-192-2026-qd-hdqt',
        IsPinned: true,
        Category: 'Chính sách TSBĐ',
      },
    ]);

    const grants = await db.query<{ privilege_type: string }>(
      `SELECT privilege_type FROM information_schema.role_table_grants
       WHERE table_schema = 'public' AND table_name = 'BlogPosts' AND grantee = 'authenticated'
       ORDER BY privilege_type`,
    );
    expect(grants.rows.map((g) => g.privilege_type)).toEqual(['DELETE', 'INSERT', 'SELECT', 'UPDATE']);
  });
});
