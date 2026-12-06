import type { AiMemoryItem } from '../../../types/ai';
import type { ToolTable } from '../toolLoop';
import { addUserMemory, loadUserMemories, removeUserMemory } from '../userMemory';

export const TEN_CONG_CU_BO_NHO = 'quanLyBoNho';

export const KHAI_BAO_CONG_CU_BO_NHO = {
  name: TEN_CONG_CU_BO_NHO,
  description:
    'Lưu, xem hoặc xóa ghi chú trong bộ nhớ dài hạn của người dùng xuyên suốt các đoạn chat. Gọi "luu" khi người dùng dặn nhớ thông tin cá nhân, chi nhánh/phòng ban, cách xưng hô, quy ước trình bày hoặc ghi chú công việc dùng cho các lần sau; gọi "xoa" khi người dùng yêu cầu quên/xóa ghi chú; gọi "xem" khi người dùng hỏi AI đang nhớ gì.',
  parameters: {
    type: 'OBJECT',
    properties: {
      hanhDong: {
        type: 'STRING',
        description: 'Thao tác với bộ nhớ: "luu" (thêm/cập nhật ghi chú), "xoa" (xóa ghi chú theo mã hoặc từ khóa), hoặc "xem" (liệt kê toàn bộ ghi chú đã lưu).',
      },
      noiDung: {
        type: 'STRING',
        description: 'Nội dung ghi chú cần lưu (với "luu") hoặc mã/từ khóa ghi chú cần xóa (với "xoa"). Bỏ trống khi "xem".',
      },
    },
    required: ['hanhDong'],
  },
};

export interface BoNhoToolDeps {
  userId: string | null;
  onMemoryChange?: (items: AiMemoryItem[]) => void;
}

export function taoCongCuBoNho(deps: BoNhoToolDeps): ToolTable {
  return {
    [TEN_CONG_CU_BO_NHO]: async (args) => {
      if (!deps.userId) {
        return {
          khongCoQuyen: 'Cần đăng nhập tài khoản để lưu và đồng bộ bộ nhớ dài hạn.',
        };
      }

      const hanhDong = typeof args.hanhDong === 'string' ? args.hanhDong.trim().toLowerCase() : 'xem';
      const noiDung = typeof args.noiDung === 'string' ? args.noiDung.trim() : '';

      if (hanhDong === 'luu') {
        if (!noiDung) {
          return { loi: 'Thiếu nội dung cần ghi nhớ.' };
        }
        const items = addUserMemory(deps.userId, noiDung, 'ai');
        deps.onMemoryChange?.(items);
        return {
          daLuu: true,
          tongGhiChu: items.length,
          noiDung: items[0]?.content ?? noiDung,
        };
      }

      if (hanhDong === 'xoa') {
        if (!noiDung) {
          return { loi: 'Thiếu mã hoặc từ khóa của ghi chú cần xóa.' };
        }
        const { items, removedCount } = removeUserMemory(deps.userId, noiDung);
        if (removedCount > 0) deps.onMemoryChange?.(items);
        return {
          daXoa: removedCount,
          tongGhiChuConLai: items.length,
        };
      }

      const items = loadUserMemories(deps.userId);
      return {
        tongGhiChu: items.length,
        danhSach: items.map((m) => ({
          id: m.id,
          noiDung: m.content,
          nguon: m.source,
          capNhat: m.updatedAt,
        })),
      };
    },
  };
}
