import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_SIZE } from '../paging';

type Result = { data?: unknown; error?: { code?: string; message: string } | null };

function builder(result: Result) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'is', 'not', 'or', 'order', 'range', 'limit', 'insert', 'update', 'upsert', 'delete', 'single', 'maybeSingle']) {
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
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'u-1' } } } }),
    },
  },
}));

import { fetchPostLoanControlRecordsAPI, savePostLoanControlRecordAPI } from '../postLoanApi';
import { fetchCustomersOf } from '../customerTransferApi';
import { saveCustomerAPI, unarchiveCustomer } from '../customerApi';
import { replaceCardSupplementaryHoldersAPI, saveCardContractAPI } from '../cardContractApi';
import { deleteBlogPostAPI, updateBlogPostAPI } from '../blogApi';
import { removeKqkdEditorAPI } from '../businessResultApi';

function enqueue(table: string, ...results: Result[]) {
  const made = results.map(builder);
  queue[table] = [...(queue[table] ?? []), ...made];
  return made;
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(queue)) delete queue[k];
});

describe('H6 — postLoanApi & customerTransferApi phân trang trên 1.000 dòng', () => {
  it('fetchPostLoanControlRecordsAPI phân trang bằng allPages, không cắt bởi limit(5000)', async () => {
    const page1 = Array.from({ length: PAGE_SIZE }, (_, i) => ({
      Id: i + 1,
      PerformedDate: '2026-08-01',
    }));
    const page2 = [{ Id: PAGE_SIZE + 1, PerformedDate: '2026-07-01' }];
    const [b1, b2] = enqueue('PostLoanControlRecords', { data: page1 }, { data: page2 });

    const rows = await fetchPostLoanControlRecordsAPI({ kind: 'all' });

    expect(rows).toHaveLength(PAGE_SIZE + 1);
    expect(b1.limit).not.toHaveBeenCalled();
    expect(b1.range).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
    expect(b2.range).toHaveBeenCalledWith(PAGE_SIZE, PAGE_SIZE * 2 - 1);
  });

  it('savePostLoanControlRecordAPI báo lỗi khi upsert trả 0 dòng', async () => {
    enqueue('PostLoanControlRecords', { data: [] });

    await expect(
      savePostLoanControlRecordAPI({
        ControlType: 'periodic',
        ControlKey: 'k-1',
        CustomerId: 1,
        DueDate: '2026-08-01',
        PerformedDate: '2026-08-01',
        Result: 'pass',
      })
    ).rejects.toThrow(/không có quyền cập nhật/);
  });

  it('fetchCustomersOf phân trang đọc đủ trên 1.000 khách hàng', async () => {
    const page1 = Array.from({ length: PAGE_SIZE }, (_, i) => ({
      Id: i + 1,
      CifKh: `CIF-${i + 1}`,
      FullName: `Khách ${i + 1}`,
    }));
    const page2 = [{ Id: PAGE_SIZE + 1, CifKh: 'CIF-1001', FullName: 'Khách 1001' }];
    const [b1, b2] = enqueue('Customers', { data: page1 }, { data: page2 });

    const list = await fetchCustomersOf('user-a');

    expect(list).toHaveLength(PAGE_SIZE + 1);
    expect(b1.range).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
    expect(b2.range).toHaveBeenCalledWith(PAGE_SIZE, PAGE_SIZE * 2 - 1);
    expect(list[PAGE_SIZE]).toEqual({ id: PAGE_SIZE + 1, cif: 'CIF-1001', name: 'Khách 1001' });
  });

  it('fetchCustomersOf giữ nguyên thông báo thiếu migration khi gặp mã PGRST205', async () => {
    enqueue('Customers', { error: { code: 'PGRST205', message: 'not found' } });

    await expect(fetchCustomersOf('user-a')).rejects.toThrow(/66_chuyen_giao_khach_hang\.sql/);
  });
});

describe('M11 — customerApi.unarchiveCustomer & giữ nguyên ProfileVersion', () => {
  it('unarchiveCustomer thành công trong 1 lệnh khi khách đang lưu trữ được bỏ lưu trữ', async () => {
    const [upd] = enqueue('Customers', { data: [{ Id: 7 }] });

    await expect(unarchiveCustomer(7)).resolves.toBeUndefined();
    expect(upd.select).toHaveBeenCalledWith('Id');
    expect(fromMock).toHaveBeenCalledTimes(1);
  });

  it('unarchiveCustomer không báo lỗi nhầm khi khách vốn đang hoạt động (ArchivedAt = null)', async () => {
    enqueue('Customers', { data: [] }, { data: { Id: 7, ArchivedAt: null } });

    await expect(unarchiveCustomer(7)).resolves.toBeUndefined();
  });

  it('unarchiveCustomer báo lỗi khi RLS chặn update và khách vẫn còn ArchivedAt', async () => {
    enqueue('Customers', { data: [] }, { data: { Id: 7, ArchivedAt: '2026-01-01T00:00:00Z' } });

    await expect(unarchiveCustomer(7)).rejects.toThrow(/không có quyền cập nhật/);
  });

  it('saveCustomerAPI giữ nguyên kiểm tra ProfileVersion khi cập nhật', async () => {
    enqueue('Customers', { data: [] });

    await expect(
      saveCustomerAPI({ Id: 7, CifKh: '001', FullName: 'Nguyễn A' })
    ).rejects.toThrow(/Thiếu phiên bản hồ sơ/);
  });
});

describe('M11 — cardContractApi, blogApi, businessResultApi chặn nuốt lỗi RLS', () => {
  it('replaceCardSupplementaryHoldersAPI cho qua khi thẻ chưa từng có thẻ phụ', async () => {
    const [del, check, ins] = enqueue(
      'CardSupplementaryHolders',
      { data: [] },
      { data: [] },
      { data: [{ Id: 1, CardContractId: 5, FullName: 'Trần B', Relation: 'Vợ/Chồng' }] }
    );

    const out = await replaceCardSupplementaryHoldersAPI(5, [
      { FullName: 'Trần B', Relation: 'Vợ/Chồng', RelationNote: null, NationalId: null },
    ]);

    expect(del.select).toHaveBeenCalledWith('*');
    expect(check.limit).toHaveBeenCalledWith(1);
    expect(ins.insert).toHaveBeenCalled();
    expect(out).toHaveLength(1);
  });

  it('replaceCardSupplementaryHoldersAPI báo lỗi và không chèn mới khi RLS chặn xoá thẻ phụ cũ', async () => {
    enqueue('CardSupplementaryHolders', { data: [] }, { data: [{ Id: 99 }] });

    await expect(
      replaceCardSupplementaryHoldersAPI(5, [
        { FullName: 'Trần B', Relation: 'Vợ/Chồng', RelationNote: null, NationalId: null },
      ])
    ).rejects.toThrow(/không có quyền cập nhật hợp đồng thẻ/);
    expect(fromMock).toHaveBeenCalledTimes(2);
  });

  it('saveCardContractAPI (update) báo lỗi khi trả 0 dòng', async () => {
    enqueue('CardContracts', { data: [] });

    await expect(
      saveCardContractAPI({ Id: 5, CustomerId: 1, CardContractNumber: 'NAT/2026/001' })
    ).rejects.toThrow(/không có quyền sửa/);
  });

  it('blogApi.deleteBlogPostAPI và updateBlogPostAPI báo lỗi khi trả 0 dòng', async () => {
    const [del, upd] = enqueue('BlogPosts', { data: [] }, { data: [] });

    await expect(deleteBlogPostAPI('post-1')).rejects.toThrow(/không có quyền xóa/);
    expect(del.select).toHaveBeenCalledWith('Id');

    await expect(
      updateBlogPostAPI('post-1', {
        title: 'Tiêu đề',
        category: 'Nghiệp vụ',
        summary: 'Tóm tắt',
        content: 'Nội dung',
        tags: [],
        isPinned: false,
      })
    ).rejects.toThrow(/không có quyền sửa/);
    expect(upd.select).toHaveBeenCalledWith('*');
  });

  it('businessResultApi.removeKqkdEditorAPI dùng .select("UserId") và báo lỗi khi trả 0 dòng', async () => {
    const [del] = enqueue('BusinessResultEditors', { data: [] });

    await expect(removeKqkdEditorAPI('u-2')).rejects.toThrow(/Không thu hồi được quyền sửa KQKD/);
    expect(del.select).toHaveBeenCalledWith('UserId');
  });
});
