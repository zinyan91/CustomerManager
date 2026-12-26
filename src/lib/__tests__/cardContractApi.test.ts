import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardSupplementaryHolder } from '../../types';

const mockFrom = vi.hoisted(() => vi.fn());

vi.mock('../supabase', () => ({
  supabase: {
    from: mockFrom,
  },
}));

import {
  fetchCardContractsAPI,
  replaceCardSupplementaryHoldersAPI,
} from '../api/cardContractApi';

describe('fetchCardContractsAPI', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('ném lỗi thật ra cho UI thay vì nuốt lỗi và trả mảng rỗng', async () => {
    mockFrom.mockReturnValue({
      select: () => ({
        order: () => ({
          range: () => Promise.resolve({ data: null, error: { message: 'permission denied for table CardContracts' } }),
        }),
      }),
    });

    await expect(fetchCardContractsAPI({ kind: 'all' })).rejects.toThrow('permission denied for table CardContracts');
  });
});

describe('replaceCardSupplementaryHoldersAPI', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  const existingRows: CardSupplementaryHolder[] = [
    {
      Id: 10,
      CardContractId: 7,
      FullName: 'Nguyễn Văn Cũ',
      Relation: 'Khác',
      RelationNote: 'Cháu ruột',
      NationalId: '012345678901',
    },
  ];

  it('khôi phục thẻ phụ cũ nếu bước chèn mới bị lỗi', async () => {
    const insertPayloads: unknown[] = [];
    let insertCall = 0;

    mockFrom.mockImplementation(() => ({
      delete: () => ({
        eq: () => ({
          select: (cols: string) => {
            expect(cols).toBe('*');
            return Promise.resolve({ data: existingRows, error: null });
          },
        }),
      }),
      insert: (rows: unknown[]) => {
        insertPayloads.push(rows);
        insertCall += 1;
        if (insertCall === 1) {
          return {
            select: () => Promise.resolve({
              data: null,
              error: { message: 'Một thẻ chính chỉ có tối đa 2 thẻ phụ' },
            }),
          };
        }
        return {
          select: () => Promise.resolve({ data: [{ Id: 11 }], error: null }),
        };
      },
    }));

    await expect(
      replaceCardSupplementaryHoldersAPI(7, [
        { FullName: 'A', Relation: 'Bố/Mẹ', RelationNote: null, NationalId: null },
        { FullName: 'B', Relation: 'Anh/Chị/Em', RelationNote: null, NationalId: null },
        { FullName: 'C', Relation: 'Khác', RelationNote: 'Bạn', NationalId: null },
      ])
    ).rejects.toThrow('Một thẻ chính chỉ có tối đa 2 thẻ phụ.');

    expect(insertPayloads).toHaveLength(2);
    expect(insertPayloads[1]).toEqual([
      {
        CardContractId: 7,
        FullName: 'Nguyễn Văn Cũ',
        Relation: 'Khác',
        RelationNote: 'Cháu ruột',
        NationalId: '012345678901',
      },
    ]);
  });

  it('báo rõ khi cả chèn mới lẫn khôi phục bản cũ đều thất bại', async () => {
    let insertCall = 0;
    mockFrom.mockImplementation(() => ({
      delete: () => ({
        eq: () => ({
          select: () => Promise.resolve({ data: existingRows, error: null }),
        }),
      }),
      insert: () => {
        insertCall += 1;
        return {
          select: () => Promise.resolve({
            data: null,
            error: { message: insertCall === 1 ? 'insert failed' : 'restore failed' },
          }),
        };
      },
    }));

    await expect(
      replaceCardSupplementaryHoldersAPI(7, [
        { FullName: 'Mới', Relation: 'Bố/Mẹ', RelationNote: null, NationalId: null },
      ])
    ).rejects.toThrow('Không thể tự khôi phục thẻ phụ cũ');
  });

  it('chặn khi xoá trả rỗng nhưng vẫn còn bản ghi (RLS không cho xoá)', async () => {
    mockFrom.mockImplementation(() => ({
      delete: () => ({
        eq: () => ({
          select: () => Promise.resolve({ data: [], error: null }),
        }),
      }),
      select: () => ({
        eq: () => ({
          limit: () => Promise.resolve({ data: [{ Id: 10 }], error: null }),
        }),
      }),
    }));

    await expect(replaceCardSupplementaryHoldersAPI(7, [])).rejects.toThrow('không có quyền cập nhật');
  });
});
