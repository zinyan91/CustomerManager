// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addUserMemory,
  clearUserMemories,
  formatUserMemoriesPrompt,
  loadUserMemories,
  removeUserMemory,
} from '../userMemory';
import { TEN_CONG_CU_BO_NHO, taoCongCuBoNho } from '../tools/boNhoNguoiDung';

describe('userMemory', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('tách biệt bộ nhớ theo userId và không ghi localStorage khi userId là null', () => {
    expect(addUserMemory(null, 'Ghi chú ẩn danh')).toEqual([]);
    expect(localStorage.length).toBe(0);

    addUserMemory('u1', 'Tôi là chuyên viên KHCN tại Chi nhánh Cần Thơ');
    addUserMemory('u2', 'Luôn trả lời ngắn gọn dạng gạch đầu dòng');

    expect(loadUserMemories('u1').map((m) => m.content)).toEqual(['Tôi là chuyên viên KHCN tại Chi nhánh Cần Thơ']);
    expect(loadUserMemories('u2').map((m) => m.content)).toEqual(['Luôn trả lời ngắn gọn dạng gạch đầu dòng']);
  });

  it('chống trùng không phân biệt dấu và cho phép xóa theo id hoặc từ khóa', () => {
    addUserMemory('u1', 'Luôn viết đơn vị triệu đồng');
    const updated = addUserMemory('u1', 'luon viet don vi trieu dong', 'ai');
    expect(updated).toHaveLength(1);
    expect(updated[0].source).toBe('ai');

    addUserMemory('u1', 'Chi nhánh phụ trách: Cần Thơ');
    const { items: afterQuery, removedCount } = removeUserMemory('u1', 'Can Tho');
    expect(removedCount).toBe(1);
    expect(afterQuery).toHaveLength(1);

    const { items: afterId } = removeUserMemory('u1', afterQuery[0].id);
    expect(afterId).toEqual([]);

    addUserMemory('u1', 'Tạm thời');
    clearUserMemories('u1');
    expect(loadUserMemories('u1')).toEqual([]);
  });

  it('định dạng khối bộ nhớ đưa vào system prompt và công cụ quanLyBoNho hoạt động đủ 3 thao tác', async () => {
    const onMemoryChange = vi.fn();
    const tool = taoCongCuBoNho({ userId: 'u1', onMemoryChange })[TEN_CONG_CU_BO_NHO];

    const saved = (await tool({ hanhDong: 'luu', noiDung: 'Xưng hô: anh - em' })) as Record<string, unknown>;
    expect(saved.daLuu).toBe(true);
    expect(onMemoryChange).toHaveBeenCalledTimes(1);

    const listed = (await tool({ hanhDong: 'xem' })) as { tongGhiChu: number; danhSach: Array<{ noiDung: string }> };
    expect(listed.tongGhiChu).toBe(1);
    expect(listed.danhSach[0].noiDung).toBe('Xưng hô: anh - em');

    const prompt = formatUserMemoriesPrompt(loadUserMemories('u1'));
    expect(prompt).toContain('BỘ NHỚ DÀI HẠN CỦA NGƯỜI DÙNG');
    expect(prompt).toContain('Xưng hô: anh - em');

    const deleted = (await tool({ hanhDong: 'xoa', noiDung: 'xung ho' })) as Record<string, unknown>;
    expect(deleted.daXoa).toBe(1);
    expect(loadUserMemories('u1')).toEqual([]);
  });
});
