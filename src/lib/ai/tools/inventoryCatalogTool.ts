import { fetchAiInventoryCatalog } from '../../api/aiInventoryReadApi';
import { computeItemRow } from '../../inventory';
import { foldSearch } from '../../textFold';
import type { ToolTable } from '../toolLoop';

const handlers: ToolTable = {
  docDanhMucCrm: async args => {
    if (args.phanHe !== 'inventory') throw new Error('Chỉ hỗ trợ tra cứu hàng tồn kho.');
    const query = foldSearch(typeof args.tuKhoa === 'string' ? args.tuKhoa : '');
    const page = typeof args.trang === 'number' && Number.isSafeInteger(args.trang) && args.trang > 0 ? args.trang : 1;
    const rows = (await fetchAiInventoryCatalog())
      .filter(r => !query || [r.CategoryName, r.Code, r.Name].some(value => foldSearch(value).includes(query)))
      .map(r => ({
        categoryName: r.CategoryName,
        ...computeItemRow({ id: r.Id, name: r.Name, code: r.Code, unit: r.Unit, unitPrice: r.UnitPrice,
          beginningQty: r.BeginningQty, importQty: r.ImportQty, exportQty: r.ExportQty }),
      }));
    return {
      nguon: '/tools/inventory', soKetQua: rows.length, trang: page,
      tongGiaTriTon: rows.reduce((sum, row) => sum + row.endingValue, 0),
      duLieu: rows.slice((page - 1) * 12, page * 12),
    };
  },
};

export const inventoryCatalogTool = {
  handlers,
  declaration: {
    name: 'docDanhMucCrm',
    description: 'Đọc hàng tồn kho theo nhóm, mã hoặc tên hàng. Tổng giá trị tồn tính trên mọi trang khớp bộ lọc.',
    parameters: {
      type: 'OBJECT', required: ['phanHe'],
      properties: {
        phanHe: { type: 'STRING', enum: ['inventory'] },
        tuKhoa: { type: 'STRING' },
        trang: { type: 'INTEGER' },
      },
    },
  },
};
