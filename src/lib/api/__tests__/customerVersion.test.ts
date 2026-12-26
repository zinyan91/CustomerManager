import { expect, it, vi } from 'vitest';
import { saveCustomerAPI } from '../customerApi';

const db = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
}));
vi.mock('../../supabase', () => ({ supabase: { from: () => db } }));

const edit = { Id: 1, CifKh: '123', FullName: 'QA' };

it('không ghi nếu thiếu phiên bản gốc', async () => {
  await expect(saveCustomerAPI({ ...edit })).rejects.toThrow('Thiếu phiên bản');
  expect(db.update).not.toHaveBeenCalled();
});

it('lọc theo phiên bản gốc và báo lỗi khi không cập nhật được dòng nào', async () => {
  db.maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(saveCustomerAPI({ ...edit, ProfileVersion: 3 })).rejects.toThrow('Hồ sơ đã thay đổi');
  expect(db.eq).toHaveBeenCalledWith('ProfileVersion', 3);
  expect(db.update.mock.calls[0][0]).not.toHaveProperty('ProfileVersion');
});
