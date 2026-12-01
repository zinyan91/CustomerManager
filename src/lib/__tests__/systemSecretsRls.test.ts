// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const M86 = readFileSync(resolve(process.cwd(), 'supabase/migrations/86_system_secrets.sql'), 'utf8');
const ROLLBACK = readFileSync(resolve(process.cwd(), 'supabase/rollbacks/86_system_secrets_rollback.sql'), 'utf8');

const UID_MASTER = '00000000-0000-0000-0000-000000000001';

async function buildDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    INSERT INTO auth.users (id) VALUES ('${UID_MASTER}');
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  `);
  await db.exec(M86);
  return db;
}

describe('migration 86: bảng SystemSecrets khóa kín phía máy chủ', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await buildDb();
  }, 120_000);

  afterAll(async () => {
    await db.close();
  });

  it('bật RLS và giữ khóa ngoài tầm đọc của anon và authenticated', async () => {
    await db.exec('RESET ROLE');
    const rls = await db.query<{ rowsecurity: boolean }>(
      `SELECT rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename = 'SystemSecrets'`,
    );
    expect(rls.rows[0]?.rowsecurity).toBe(true);

    await db.exec('SET ROLE service_role');
    await db.query(
      `INSERT INTO public."SystemSecrets" ("Key", "Value", "UpdatedBy") VALUES ($1, $2, $3)`,
      ['gemini_api_key', 'test-rls-secret-value', UID_MASTER],
    );

    const readService = await db.query<{ Value: string }>(
      `SELECT "Value" FROM public."SystemSecrets" WHERE "Key" = 'gemini_api_key'`,
    );
    expect(readService.rows[0]?.Value).toBe('test-rls-secret-value');

    for (const role of ['anon', 'authenticated'] as const) {
      await db.exec('RESET ROLE');
      await db.exec(`SET ROLE ${role}`);
      await expect(db.query(`SELECT * FROM public."SystemSecrets"`)).rejects.toThrow(/permission denied/i);
      await expect(
        db.query(`INSERT INTO public."SystemSecrets" ("Key", "Value") VALUES ('x', 'y')`),
      ).rejects.toThrow(/permission denied/i);
      await expect(
        db.query(`UPDATE public."SystemSecrets" SET "Value" = 'z' WHERE "Key" = 'gemini_api_key'`),
      ).rejects.toThrow(/permission denied/i);
      await expect(
        db.query(`DELETE FROM public."SystemSecrets" WHERE "Key" = 'gemini_api_key'`),
      ).rejects.toThrow(/permission denied/i);
    }
  });

  it('rollback gỡ sạch bảng SystemSecrets', async () => {
    await db.exec('RESET ROLE');
    await db.exec(ROLLBACK);
    const exists = await db.query(
      `SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'SystemSecrets'`,
    );
    expect(exists.rows).toHaveLength(0);
  });
});
