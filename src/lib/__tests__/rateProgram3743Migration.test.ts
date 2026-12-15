// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { findActiveProgram, type RateProgram, type RateProgramTier, type RateProgramCondition } from '../rateQuote';
import { buildRateSheetParts } from '../rateSheet';
const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const SCHEMA = ['09_rate_programs', '10_rate_program_tdh_verified', '15_rate_program_scope'].map((name) => read(`supabase/migrations/${name}.sql`));
const migration = 'supabase/migrations/91_lscv_3743.sql';

describe('3743/2026/TB-TGĐ', () => {
  it('đổi biểu ngày 16/12, giữ lịch sử và không nhân đôi khi chạy lại', async () => {
    const db = new PGlite();
    try {
      await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
        CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;`);
      for (const sql of SCHEMA) await db.exec(sql);
      await db.exec(read('supabase/migrations/79_lscv_khcn_quy_iv_3177.sql'));
      await db.exec(read(migration));
      await db.exec(read(migration));
      const { rows } = await db.query<RateProgram>(`SELECT *, "EffectiveFrom"::text AS "EffectiveFrom",
        "EffectiveTo"::text AS "EffectiveTo" FROM "RatePrograms"`);
      expect(rows.filter(p => p.DocumentNumber.startsWith('3743/'))).toHaveLength(2);
      for (const kind of ['cho_vay_ngan_han', 'cho_vay_trung_dai_han'] as const) {
        const short = kind === 'cho_vay_ngan_han';
        const old = findActiveProgram(rows, kind, '2026-12-15');
        expect(old?.DocumentNumber).toMatch(/^3177\//);
        expect(old?.EffectiveTo).toBe('2026-12-15');
        const program = findActiveProgram(rows, kind, '2026-12-16')!;
        expect(program.DocumentNumber).toMatch(/^3743\//);
        expect(program).toMatchObject({ SourceVerified: true, EffectiveTo: null });
        const children = async <T>(table: string, order = 'SortOrder') =>
          (await db.query<T>(`SELECT * FROM "RateProgram${table}" WHERE "ProgramId"=$1 ORDER BY "${order}"`, [program.Id])).rows;
        const tiers = (await children<RateProgramTier>('Tiers')).map(t => ({
          ...t, RateAnnual: Number(t.RateAnnual), MinFeeRatio: Number(t.MinFeeRatio),
        }));
        expect(tiers.map(t => [t.FixedMonths, t.RateAnnual, t.MinFeeRatio])).toEqual(short
          ? [[5,.094,.008],[6,.101,.01],[9,.104,.015],[12,.113,.02]]
          : [[6,.11,.02],[12,.115,.02]]);
        expect((await children<{ RateIdCode: string }>('FbeCodes')).map(c => Number(c.RateIdCode)))
          .toEqual(short ? [20168,20169,20170,20171] : [20172,20173,20174,20175]);
        expect((await children<{ FeeRatio: string }>('PrepaymentFees','YearFrom')).map(f => Number(f.FeeRatio)))
          .toEqual(short ? [0] : [.03,.02,.015,.01,0]);
        const conditions = await children<RateProgramCondition>('Conditions');
        const html = buildRateSheetParts({ program, tiers, conditions }).bodyHtml;
        expect(html).toContain(short ? 'CASA' : '30 ngày');
        if (short) {
          expect(html).toContain('0,3 điểm phần trăm');
          expect(html).toContain('Chọn một trong hai điều kiện');
          expect(html).toContain('Thu phí');
          expect(html).toContain('Phong tỏa CASA');
          expect(html).toContain('0,5%');
          expect(html).toContain('2 triệu đồng');
          expect(html).not.toContain('Doanh thu phí dịch vụ tối thiểu');
        } else {
          expect(Number(program.FloatingSpreadAnnual)).toBe(.035);
          expect(program.RateResetMonths).toBe(3);
          expect(html).not.toContain('0,3 điểm phần trăm');
        }
      }
    } finally {
      await db.close();
    }
  }, 60_000);
});
