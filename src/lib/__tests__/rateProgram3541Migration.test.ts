// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildDepositRateRows, type RateProgram, type RateProgramTier } from '../rateQuote';
import { buildRateSheetParts } from '../rateSheet';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const SCHEMA = ['09_rate_programs', '10_rate_program_tdh_verified', '15_rate_program_scope'].map((name) => read(`supabase/migrations/${name}.sql`));
const M84 = read('supabase/migrations/84_huy_dong_tuan_le_vang_3541.sql');

let db: PGlite;

async function programId(doc: string): Promise<number> {
  const r = await db.query<{ Id: number }>('SELECT "Id" FROM public."RatePrograms" WHERE "DocumentNumber" = $1', [doc]);
  expect(r.rows).toHaveLength(1);
  return r.rows[0].Id;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
  `);
  for (const sql of SCHEMA) await db.exec(sql);
  // Chạy hai lần liên tiếp: lần sau phải bỏ qua, không nhân đôi dòng.
  for (let i = 0; i < 2; i += 1) {
    await db.exec(M84);
  }
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe('migration 84 — huy động 3541/2026/TB-TGĐ', () => {
  it('đủ 119 dòng: 75 quầy, 20 phong tỏa CASA, 4 online, 20 VOF', async () => {
    const pid = await programId('3541/2026/TB-TGĐ');
    const r = await db.query<{ Channel: string; casa: boolean; n: number }>(
      `SELECT "Channel", coalesce("BalanceTierLabel", '') LIKE 'Tiết kiệm phong tỏa CASA%' AS casa, count(*)::int AS n
         FROM public."RateProgramTiers" WHERE "ProgramId" = $1 GROUP BY 1, 2 ORDER BY 1, 2`,
      [pid],
    );
    expect(r.rows).toEqual([
      { Channel: 'ftp', casa: false, n: 16 },
      { Channel: 'ftp', casa: true, n: 4 },
      { Channel: 'online', casa: false, n: 4 },
      { Channel: 'quay', casa: false, n: 75 },
      { Channel: 'quay', casa: true, n: 20 },
    ]);
  });

  it('hiệu lực 01/12 → 08/12/2026 và khớp mức lãi suất tăng mới kỳ 12 tháng + CASA', async () => {
    const pid = await programId('3541/2026/TB-TGĐ');
    const p = await db.query<{ EffectiveFrom: Date; EffectiveTo: Date; SourceVerified: boolean }>(
      'SELECT "EffectiveFrom", "EffectiveTo", "SourceVerified" FROM public."RatePrograms" WHERE "Id" = $1', [pid]);
    expect(p.rows[0].SourceVerified).toBe(true);
    expect(p.rows[0].EffectiveFrom.toISOString().slice(0, 10)).toBe('2026-12-01');
    expect(p.rows[0].EffectiveTo.toISOString().slice(0, 10)).toBe('2026-12-08');

    const rate = async (label: string, band: string | null, mode: string, tenor: number) => {
      const r = await db.query<{ RateAnnual: string }>(
        `SELECT "RateAnnual" FROM public."RateProgramTiers"
          WHERE "ProgramId" = $1 AND "Label" = $2 AND "BalanceTierLabel" IS NOT DISTINCT FROM $3 AND "PayoutMode" = $4 AND "TenorMonths" = $5`,
        [pid, label, band, mode, tenor]);
      expect(r.rows).toHaveLength(1);
      return Number(r.rows[0].RateAnnual);
    };

    expect(await rate('Quầy — 12 tháng — lãi cuối kỳ', 'Quy mô KH < 100 triệu đồng', 'cuoi_ky', 12)).toBe(0.084);
    expect(await rate('Quầy — 12 tháng — lãi trả trước', 'Quy mô KH < 100 triệu đồng', 'tra_truoc', 12)).toBe(0.0791);
    expect(await rate('Quầy — 12 tháng — lãi cuối kỳ', 'Quy mô KH ≥ 5 tỷ đồng', 'cuoi_ky', 12)).toBe(0.09);
    expect(await rate('Quầy — 12 tháng — lãi trả trước', 'Quy mô KH ≥ 5 tỷ đồng', 'tra_truoc', 12)).toBe(0.0825);
    expect(await rate('Phong tỏa CASA — 12 tháng — lãi trả trước', 'Tiết kiệm phong tỏa CASA · Quy mô KH < 100 triệu đồng', 'tra_truoc', 12)).toBe(0.086);
    expect(await rate('Phong tỏa CASA — 12 tháng — lãi trả trước', 'Tiết kiệm phong tỏa CASA · 100 triệu đồng ≤ Quy mô KH < 1 tỷ đồng', 'tra_truoc', 12)).toBe(0.0867);
    expect(await rate('FTP mua (VOF) phong tỏa CASA — 12 tháng — lãi trả trước', 'Tiết kiệm phong tỏa CASA', 'tra_truoc', 12)).toBe(0.0877);
  });

  it('buildDepositRateRows tách riêng 20 dòng phong tỏa CASA', async () => {
    const pid = await programId('3541/2026/TB-TGĐ');
    const r = await db.query<RateProgramTier>('SELECT * FROM public."RateProgramTiers" WHERE "ProgramId" = $1', [pid]);
    const rows = buildDepositRateRows(r.rows.map((t) => ({ ...t, RateAnnual: Number(t.RateAnnual) })));
    const casa = rows.filter((row) => row.balanceTierLabel.startsWith('Tiết kiệm phong tỏa CASA ·'));
    expect(casa).toHaveLength(20);
    expect(casa.every((row) => row.byChannel.quay !== undefined && row.byChannel.online === undefined)).toBe(true);
  });

  it('bản xuất 3541 chỉ ghi khoảng ngày cho Tuần lễ vàng tại quầy', async () => {
    const pid = await programId('3541/2026/TB-TGĐ');
    const { rows: [program] } = await db.query<RateProgram>('SELECT * FROM public."RatePrograms" WHERE "Id" = $1', [pid]);
    const { rows } = await db.query<RateProgramTier>('SELECT * FROM public."RateProgramTiers" WHERE "ProgramId" = $1', [pid]);
    const tiers = rows.map(tier => ({ ...tier, RateAnnual: Number(tier.RateAnnual) }));
    expect(buildRateSheetParts({ program, tiers, channel: 'quay' }).bodyHtml)
      .toContain('6 tháng (180–239 ngày), 9 tháng (270–299 ngày), 12 tháng (365–425 ngày)');
    expect(buildRateSheetParts({ program, tiers, channel: 'online' }).bodyHtml).not.toContain('180–239');
  });
});
