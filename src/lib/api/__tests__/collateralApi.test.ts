import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_SIZE } from '../paging';

type Result = { data?: unknown; error?: { code?: string; message: string } | null };

function builder(result: Result) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'is', 'not', 'or', 'order', 'range', 'limit', 'like', 'ilike', 'insert', 'update', 'delete', 'single', 'maybeSingle']) {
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
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

import {
  deleteCollateralAPI,
  fetchCollateralAppraisalsAPI,
  findContractsUsingCollateralAPI,
  findCreditContractsUsingCollateralAPI,
  saveCollateralAPI,
  saveCollateralAppraisalAPI,
} from '../collateralApi';

function enqueue(table: string, ...results: Result[]) {
  const made = results.map(builder);
  queue[table] = [...(queue[table] ?? []), ...made];
  return made;
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(queue)) delete queue[k];
});

describe('H6 — collateralApi phân trang quá 1.000 dòng', () => {
  it('findContractsUsingCollateralAPI đọc hết nhiều trang và khớp đúng phần tử CSV', async () => {
    const page1 = Array.from({ length: PAGE_SIZE }, (_, i) => ({
      Id: i + 1,
      ContractNumber: `KUNN-${i + 1}`,
      CollateralId: null,
      CollateralIds: i === 0 ? '10, 21' : '99',
    }));
    const page2 = [
      { Id: PAGE_SIZE + 1, ContractNumber: 'KUNN-1001', CollateralId: null, CollateralIds: '10, 1, 21' },
      { Id: PAGE_SIZE + 2, ContractNumber: 'KUNN-1002', CollateralId: 1, CollateralIds: null },
    ];
    const [b1, b2] = enqueue('LoanContracts', { data: page1 }, { data: page2 });

    const found = await findContractsUsingCollateralAPI(1);

    expect(b1.range).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
    expect(b2.range).toHaveBeenCalledWith(PAGE_SIZE, PAGE_SIZE * 2 - 1);
    expect(b1.order).toHaveBeenCalledWith('Id', { ascending: true });
    expect(found.map((c) => c.ContractNumber)).toEqual(['KUNN-1001', 'KUNN-1002']);
  });

  it('fetchCollateralAppraisalsAPI đọc hết nhiều trang thay vì bị cắt ở limit(2000)/1000', async () => {
    const page1 = Array.from({ length: PAGE_SIZE }, (_, i) => ({ Id: i + 1, CollateralId: 7 }));
    const page2 = Array.from({ length: PAGE_SIZE }, (_, i) => ({ Id: PAGE_SIZE + i + 1, CollateralId: 7 }));
    const page3 = [{ Id: PAGE_SIZE * 2 + 1, CollateralId: 7 }];
    const [b1, b2, b3] = enqueue('CollateralAppraisals', { data: page1 }, { data: page2 }, { data: page3 });

    const list = await fetchCollateralAppraisalsAPI(7);

    expect(list).toHaveLength(PAGE_SIZE * 2 + 1);
    expect(b1.limit).not.toHaveBeenCalled();
    expect(b1.eq).toHaveBeenCalledWith('CollateralId', 7);
    expect(b1.range).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
    expect(b2.range).toHaveBeenCalledWith(PAGE_SIZE, PAGE_SIZE * 2 - 1);
    expect(b3.range).toHaveBeenCalledWith(PAGE_SIZE * 2, PAGE_SIZE * 3 - 1);
  });
});

describe('H7 — deleteCollateralAPI kiểm tra cả CreditContracts.CollateralIds', () => {
  it('findCreditContractsUsingCollateralAPI phân trang và so từng phần tử CSV, không dùng LIKE', async () => {
    const page1 = Array.from({ length: PAGE_SIZE }, (_, i) => ({
      Id: i + 1,
      HdtdNumber: `HDTD-${i + 1}`,
      CollateralIds: i === 0 ? '10, 21, 100' : '55',
    }));
    const page2 = [
      { Id: PAGE_SIZE + 1, HdtdNumber: 'HDTD-MATCH', CollateralIds: ' 2, 1 , 3 ' },
    ];
    const [b1, b2] = enqueue('CreditContracts', { data: page1 }, { data: page2 });

    const found = await findCreditContractsUsingCollateralAPI(1);

    expect(b1.like).not.toHaveBeenCalled();
    expect(b1.ilike).not.toHaveBeenCalled();
    expect(b1.not).toHaveBeenCalledWith('CollateralIds', 'is', null);
    expect(b1.range).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
    expect(b2.range).toHaveBeenCalledWith(PAGE_SIZE, PAGE_SIZE * 2 - 1);
    expect(found.map((cc) => cc.HdtdNumber)).toEqual(['HDTD-MATCH']);
  });

  it('chặn xóa và nêu rõ số HĐTD khi TSĐB còn gắn trong CreditContracts.CollateralIds', async () => {
    enqueue('LoanContracts', { data: [] });
    enqueue('CreditContracts', {
      data: [
        { Id: 10, HdtdNumber: '2002/HĐTD/001', CollateralIds: '10, 5, 20' },
        { Id: 11, HdtdNumber: '2002/HĐTD/002', CollateralIds: '50, 15' },
        { Id: 12, HdtdNumber: '2002/HĐTD/003', CollateralIds: '5' },
      ],
    });

    await expect(deleteCollateralAPI(5)).rejects.toThrow(
      /2 HĐTD \(2002\/HĐTD\/001, 2002\/HĐTD\/003\)/
    );
    expect(fromMock).not.toHaveBeenCalledWith('Collaterals');
  });

  it('cho phép xóa khi CreditContracts.CollateralIds chỉ chứa ID gần giống (15, 50) chứ không chứa 5', async () => {
    enqueue('LoanContracts', { data: [] });
    enqueue('CreditContracts', {
      data: [{ Id: 11, HdtdNumber: '2002/HĐTD/002', CollateralIds: '50, 15' }],
    });
    const [del] = enqueue('Collaterals', { data: [{ Id: 5 }] });

    await deleteCollateralAPI(5);

    expect(del.delete).toHaveBeenCalled();
    expect(del.eq).toHaveBeenCalledWith('Id', 5);
    expect(del.select).toHaveBeenCalledWith('Id');
  });
});

describe('M11 — collateralApi chặn nuốt lỗi RLS trả 0 dòng', () => {
  it('deleteCollateralAPI báo lỗi khi delete().select() trả 0 dòng', async () => {
    enqueue('LoanContracts', { data: [] });
    enqueue('CreditContracts', { data: [] });
    const [del] = enqueue('Collaterals', { data: [] });

    await expect(deleteCollateralAPI(5)).rejects.toThrow(/không có quyền xoá TSĐB/);
    expect(del.select).toHaveBeenCalledWith('Id');
  });

  it('saveCollateralAPI (update) báo lỗi khi update().select() trả 0 dòng', async () => {
    const [upd] = enqueue('Collaterals', { data: [] });

    await expect(
      saveCollateralAPI({ Id: 9, CustomerId: 1, AssetCode: null, AppraisedValue: 500_000_000 })
    ).rejects.toThrow(/không có quyền sửa TSĐB/);
    expect(upd.update).toHaveBeenCalled();
    expect(upd.select).toHaveBeenCalled();
  });

  it('saveCollateralAPI (update) trả bản ghi khi cập nhật thành công', async () => {
    const saved = { Id: 9, CustomerId: 1, AssetCode: null, AppraisedValue: 500_000_000, LtvPercent: 70 };
    enqueue('Collaterals', { data: [saved] });

    const out = await saveCollateralAPI({ Id: 9, CustomerId: 1, AssetCode: null, AppraisedValue: 500_000_000, LtvPercent: 70 });
    expect(out).toEqual(saved);
  });
});

describe('Med 5 — saveCollateralAppraisalAPI không tự ghi LtvPercent = 0', () => {
  it('suy LtvPercent từ AssetType khi caller không truyền LtvPercent', async () => {
    const [ins] = enqueue('CollateralAppraisals', { data: { Id: 1, CollateralId: 9, LtvPercent: 80 } });

    await saveCollateralAppraisalAPI({
      CollateralId: 9,
      AppraisalDate: '2026-08-01',
      AppraisedValue: 1_000_000_000,
      AssetType: 'Loại 1',
    });

    expect(ins.insert).toHaveBeenCalledWith([
      expect.objectContaining({ CollateralId: 9, AssetType: 'Loại 1', LtvPercent: 80 }),
    ]);
  });

  it('giữ nguyên LtvPercent = 0 cho tài sản hạn chế nhận và LTV tùy chỉnh khi hợp lệ', async () => {
    const [ins1] = enqueue('CollateralAppraisals', { data: { Id: 2, CollateralId: 9, LtvPercent: 0 } });
    await saveCollateralAppraisalAPI({
      CollateralId: 9,
      AppraisalDate: '2026-08-01',
      AppraisedValue: 1_000_000_000,
      AssetType: 'Hạn chế nhận TS',
      LtvPercent: 0,
    });
    expect(ins1.insert).toHaveBeenCalledWith([
      expect.objectContaining({ AssetType: 'Hạn chế nhận TS', LtvPercent: 0 }),
    ]);

    const [ins2] = enqueue('CollateralAppraisals', { data: { Id: 3, CollateralId: 9, LtvPercent: 65 } });
    await saveCollateralAppraisalAPI({
      CollateralId: 9,
      AppraisalDate: '2026-08-01',
      AppraisedValue: 1_000_000_000,
      AssetType: 'Loại 1',
      LtvPercent: 65,
    });
    expect(ins2.insert).toHaveBeenCalledWith([
      expect.objectContaining({ LtvPercent: 65 }),
    ]);
  });
});
