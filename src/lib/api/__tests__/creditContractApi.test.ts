import { beforeEach, describe, expect, it, vi } from 'vitest';

type Result = { data?: unknown; error?: { code?: string; message: string } | null };

function builder(result: Result) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'is', 'order', 'range', 'insert', 'update', 'delete', 'single', 'maybeSingle']) {
    b[m] = vi.fn(() => b);
  }
  b.then = (ok: (v: Result) => unknown, fail: (e: unknown) => unknown) =>
    Promise.resolve({ data: null, error: null, ...result }).then(ok, fail);
  return b as Record<string, ReturnType<typeof vi.fn>> & PromiseLike<Result>;
}

const queue: Record<string, ReturnType<typeof builder>[]> = {};
const fromMock = vi.fn((table: string) => {
  const next = queue[table]?.shift();
  if (!next) throw new Error(`Không có builder giả cho bảng ${table}`);
  return next;
});

vi.mock('../../supabase', () => ({
  supabase: {
    from: (table: string) => fromMock(table),
  },
}));

vi.mock('../customerApi', () => ({
  unarchiveCustomer: vi.fn().mockResolvedValue(undefined),
  fetchCustomerIdsInScopeAPI: vi.fn().mockResolvedValue(null),
}));

import { saveCreditContractAPI } from '../creditContractApi';

function enqueue(table: string, ...results: Result[]) {
  const made = results.map(builder);
  queue[table] = [...(queue[table] ?? []), ...made];
  return made;
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(queue)) delete queue[k];
});

describe('Med 4 — saveCreditContractAPI không ép IsClosed = false trên UPDATE', () => {
  it('UPDATE không truyền IsClosed thì không gửi cột IsClosed (không tự mở lại HĐTD đã đóng)', async () => {
    const [upd] = enqueue('CreditContracts', {
      data: { Id: 12, CustomerId: 1, HdtdNumber: 'HD-12', IsClosed: true },
    });

    await saveCreditContractAPI({
      Id: 12,
      CustomerId: 1,
      HdtdNumber: 'HD-12',
      Note: 'Cập nhật ghi chú',
    });

    const payload = upd.update.mock.calls[0][0] as Record<string, unknown>;
    expect('IsClosed' in payload).toBe(false);
    expect(payload.Note).toBe('Cập nhật ghi chú');
  });

  it('UPDATE truyền rõ IsClosed: true hoặc false thì gửi đúng giá trị đó', async () => {
    const [updClose] = enqueue('CreditContracts', {
      data: { Id: 12, CustomerId: 1, HdtdNumber: 'HD-12', IsClosed: true },
    });
    await saveCreditContractAPI({ Id: 12, CustomerId: 1, HdtdNumber: 'HD-12', IsClosed: true });
    expect(updClose.update.mock.calls[0][0]).toMatchObject({ IsClosed: true });

    const [updOpen] = enqueue('CreditContracts', {
      data: { Id: 12, CustomerId: 1, HdtdNumber: 'HD-12', IsClosed: false },
    });
    await saveCreditContractAPI({ Id: 12, CustomerId: 1, HdtdNumber: 'HD-12', IsClosed: false });
    expect(updOpen.update.mock.calls[0][0]).toMatchObject({ IsClosed: false });
  });

  it('INSERT không truyền IsClosed thì mặc định IsClosed = false', async () => {
    const [ins] = enqueue('CreditContracts', {
      data: { Id: 99, CustomerId: 1, HdtdNumber: 'HD-99', IsClosed: false },
    });

    await saveCreditContractAPI({ CustomerId: 1, HdtdNumber: 'HD-99' });

    expect(ins.insert).toHaveBeenCalledWith([
      expect.objectContaining({ CustomerId: 1, HdtdNumber: 'HD-99', IsClosed: false }),
    ]);
  });
});
