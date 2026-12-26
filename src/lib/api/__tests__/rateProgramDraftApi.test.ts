import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RateProgram } from '../../rateQuote';

interface QueryCall {
  table: string;
  op: 'select' | 'update' | 'insert' | 'delete';
  payload?: unknown;
  orders: string[];
  eqs: [string, unknown][];
  ins: [string, unknown[]][];
  hasSelectAfterMutation: boolean;
}

const state = vi.hoisted(() => ({
  calls: [] as QueryCall[],
  handlers: [] as Array<(call: QueryCall) => { data: unknown; error: { message: string } | null }>,
}));

function makeBuilder(table: string) {
  const call: QueryCall = {
    table,
    op: 'select',
    orders: [],
    eqs: [],
    ins: [],
    hasSelectAfterMutation: false,
  };

  const resolve = () => {
    state.calls.push({ ...call, orders: [...call.orders], eqs: [...call.eqs], ins: [...call.ins] });
    const handler = state.handlers.shift();
    const res = handler ? handler(call) : { data: [], error: null };
    return Promise.resolve(res);
  };

  const builder = {
    select: () => {
      if (call.op !== 'select') call.hasSelectAfterMutation = true;
      return builder;
    },
    update: (payload: unknown) => {
      call.op = 'update';
      call.payload = payload;
      return builder;
    },
    insert: (payload: unknown) => {
      call.op = 'insert';
      call.payload = payload;
      return builder;
    },
    delete: () => {
      call.op = 'delete';
      return builder;
    },
    eq: (col: string, val: unknown) => {
      call.eqs.push([col, val]);
      return builder;
    },
    in: (col: string, vals: unknown[]) => {
      call.ins.push([col, vals]);
      return builder;
    },
    order: (col: string) => {
      call.orders.push(col);
      return builder;
    },
    then: <TResult1 = unknown, TResult2 = never>(
      onfulfilled?: ((value: { data: unknown; error: { message: string } | null }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ) => resolve().then(onfulfilled, onrejected),
  };

  return builder;
}

vi.mock('../../supabase', () => ({
  supabase: {
    from: (table: string) => makeBuilder(table),
  },
}));

vi.mock('../rateQuoteApi', () => ({
  cloneRateProgramAPI: vi.fn(),
}));

import {
  fetchRateProgramDataAPI,
  replaceDraftSectionAPI,
  updateDraftProgramAPI,
} from '../rateProgramDraftApi';

const shortTermProgram: RateProgram = {
  Id: 10,
  Kind: 'cho_vay_ngan_han',
  Name: 'Ngắn hạn 2026',
  DocumentNumber: '2500/2026/TB-BĐH',
  EffectiveFrom: '2026-12-01',
  AllowRateReduction: true,
  AllowPrepayFeeWaive: true,
  SourceVerified: false,
};

describe('rateProgramDraftApi', () => {
  beforeEach(() => {
    state.calls = [];
    state.handlers = [];
  });

  it('updateDraftProgramAPI không gửi cột RateFloorAnnual lên RatePrograms', async () => {
    state.handlers.push(() => ({ data: [{ Id: 10 }], error: null }));

    await updateDraftProgramAPI(10, {
      DocumentNumber: '2500/2026/TB-BĐH',
      Name: 'Ngắn hạn 2026',
      EffectiveFrom: '2026-12-01',
      FloatingSpreadAnnual: 0.03,
      RateFloorAnnual: 0.065,
    });

    expect(state.calls).toHaveLength(1);
    const updateCall = state.calls[0];
    expect(updateCall.table).toBe('RatePrograms');
    expect(updateCall.op).toBe('update');
    const payload = updateCall.payload as Record<string, unknown>;
    expect('RateFloorAnnual' in payload).toBe(false);
    expect(payload.DocumentNumber).toBe('2500/2026/TB-BĐH');
    expect(payload.FloatingSpreadAnnual).toBe(0.03);
    expect(updateCall.hasSelectAfterMutation).toBe(true);
  });

  it('fetchRateProgramDataAPI không sắp xếp theo SortOrder trên RateProgramPrepaymentFees', async () => {
    state.handlers.push(
      () => ({ data: [], error: null }),
      () => ({ data: [{ Id: 1, YearFrom: 1, FeeRatio: 0.005 }], error: null }),
      () => ({ data: [], error: null }),
      () => ({ data: [], error: null })
    );

    const res = await fetchRateProgramDataAPI(shortTermProgram);
    expect(res.sections.prepaymentFees).toHaveLength(1);

    const prepayCall = state.calls.find(c => c.table === 'RateProgramPrepaymentFees');
    expect(prepayCall).toBeDefined();
    expect(prepayCall!.orders).toEqual(['AppliesTo', 'YearFrom', 'Id']);
    expect(prepayCall!.orders).not.toContain('SortOrder');

    const tierCall = state.calls.find(c => c.table === 'RateProgramTiers');
    expect(tierCall!.orders).toEqual(['SortOrder', 'Id']);
  });

  it('replaceDraftSectionAPI trên prepaymentFees xóa cũ trước khi chèn mới và không ghi SortOrder', async () => {
    state.handlers.push(
      () => ({
        data: [
          { Id: 101, ProgramId: 10, AppliesTo: null, YearFrom: 1, YearTo: 1, FeeRatio: 0.04, Note: null },
        ],
        error: null,
      }),
      () => ({ data: [{ Id: 101 }], error: null }),
      () => ({ data: null, error: null })
    );

    await replaceDraftSectionAPI(10, 'prepaymentFees', [
      { AppliesTo: '   ', YearFrom: 1, YearTo: 1, FeeRatio: 0.03, Note: 'Mới' },
    ]);

    expect(state.calls.map(c => c.op)).toEqual(['select', 'delete', 'insert']);
    expect(state.calls[0].orders).toEqual(['AppliesTo', 'YearFrom', 'Id']);
    expect(state.calls[1].ins).toEqual([['Id', [101]]]);
    expect(state.calls[1].hasSelectAfterMutation).toBe(true);

    const inserted = state.calls[2].payload as Record<string, unknown>[];
    expect(inserted).toHaveLength(1);
    expect('SortOrder' in inserted[0]).toBe(false);
    expect(inserted[0].AppliesTo).toBeNull();
    expect(inserted[0].YearFrom).toBe(1);
    expect(inserted[0].FeeRatio).toBe(0.03);
    expect(inserted[0].ProgramId).toBe(10);
  });

  it('replaceDraftSectionAPI trên loanTiers xóa cũ trước và ghi SortOrder tăng dần', async () => {
    state.handlers.push(
      () => ({ data: [{ Id: 201, ProgramId: 10, Label: 'Cũ', SortOrder: 10 }], error: null }),
      () => ({ data: [{ Id: 201 }], error: null }),
      () => ({ data: null, error: null })
    );

    await replaceDraftSectionAPI(10, 'loanTiers', [
      { Label: 'Cố định 3 tháng', RateAnnual: 0.065 },
      { Label: 'Cố định 6 tháng', RateAnnual: 0.07 },
    ]);

    expect(state.calls.map(c => c.op)).toEqual(['select', 'delete', 'insert']);
    const inserted = state.calls[2].payload as Record<string, unknown>[];
    expect(inserted.map(r => r.SortOrder)).toEqual([10, 20]);
  });

  it('không nuốt lỗi RLS khi xóa dòng cũ trả thiếu số dòng và không chèn dòng mới', async () => {
    state.handlers.push(
      () => ({ data: [{ Id: 301, ProgramId: 10, YearFrom: 1 }], error: null }),
      () => ({ data: [], error: null })
    );

    await expect(
      replaceDraftSectionAPI(10, 'prepaymentFees', [{ YearFrom: 1, FeeRatio: 0.02 }])
    ).rejects.toThrow(/chỉ admin sửa được bản nháp/);

    expect(state.calls.map(c => c.op)).toEqual(['select', 'delete']);
  });

  it('khôi phục dòng cũ từ RAM nếu chèn dòng mới thất bại', async () => {
    state.handlers.push(
      () => ({
        data: [
          { Id: 401, ProgramId: 10, AppliesTo: 'Vay từng lần', YearFrom: 1, YearTo: null, FeeRatio: 0.005, Note: 'Gốc' },
        ],
        error: null,
      }),
      () => ({ data: [{ Id: 401 }], error: null }),
      () => ({ data: null, error: { message: 'duplicate key value violates unique constraint' } }),
      () => ({ data: null, error: null })
    );

    await expect(
      replaceDraftSectionAPI(10, 'prepaymentFees', [
        { AppliesTo: 'Vay từng lần', YearFrom: 1, FeeRatio: 0.01 },
        { AppliesTo: 'Vay từng lần', YearFrom: 2, FeeRatio: 0.02 },
      ])
    ).rejects.toThrow(/duplicate key/);

    expect(state.calls.map(c => c.op)).toEqual(['select', 'delete', 'insert', 'insert']);
    const restored = state.calls[3].payload as Record<string, unknown>[];
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({
      ProgramId: 10,
      AppliesTo: 'Vay từng lần',
      YearFrom: 1,
      FeeRatio: 0.005,
      Note: 'Gốc',
    });
    expect('SortOrder' in restored[0]).toBe(false);
  });

  it('báo rõ cả hai lỗi nếu chèn mới lỗi và khôi phục dòng cũ cũng thất bại', async () => {
    state.handlers.push(
      () => ({ data: [{ Id: 501, ProgramId: 10, Label: 'Cũ', SortOrder: 10 }], error: null }),
      () => ({ data: [{ Id: 501 }], error: null }),
      () => ({ data: null, error: { message: 'insert failed' } }),
      () => ({ data: null, error: { message: 'restore failed' } })
    );

    await expect(
      replaceDraftSectionAPI(10, 'loanTiers', [{ Label: 'Mới' }])
    ).rejects.toThrow(/insert failed[\s\S]*restore failed/);
  });
});
