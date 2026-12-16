import type { AiWriteProposal } from '../../types/ai';
import { foldSearch } from '../textFold';

export type StockRow = {
  Id: string; CategoryName: string; Code: string; Name: string; Unit: string;
  UnitPrice: number; BeginningQty: number; ImportQty: number; ExportQty: number; UpdatedAt: string;
};

const labels = { CategoryName: 'Nhóm hàng', Code: 'Mã hàng', Name: 'Tên hàng', Unit: 'Đơn vị tính',
  UnitPrice: 'Đơn giá', BeginningQty: 'Tồn đầu kỳ', ImportQty: 'Nhập trong kỳ', ExportQty: 'Xuất trong kỳ' };
const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const group = (v: string) => foldSearch(v).replace(/^htk\s+/, '');

export const STOCK_UNCHANGED = 'Dữ liệu trùng với số liệu đang lưu.';

export function inventoryProposal(args: Record<string, unknown>, rows: StockRow[], id: string):
  { proposal: AiWriteProposal } | { error: string } {
  const category = text(args.nhomHang);
  const code = text(args.maHang);
  const name = text(args.tenHang);
  if (!code && !name) return { error: 'Cần mã hoặc tên mặt hàng.' };
  const exact = rows.filter(r => r.CategoryName === category);
  const scope = !category ? rows : exact.length ? exact : rows.filter(r => group(r.CategoryName) === group(category));
  const matches = scope.filter(r => code ? foldSearch(r.Code) === foldSearch(code) : foldSearch(r.Name) === foldSearch(name));
  if (matches.length > 1) return { error: 'Có nhiều mặt hàng phù hợp. Cần xác định nhóm và mã hàng duy nhất.' };
  const old = matches[0];
  if (old && code && name && foldSearch(name) !== foldSearch(old.Name) && args.doiTenThanh === undefined)
    return { error: 'Mã hàng và tên hàng không khớp. Hãy kiểm tra lại hoặc chỉ rõ tên mới.' };
  if (old && args.thaoTacKho === 'them') return { error: 'Mặt hàng đã có trong kho. Hãy kiểm tra trước khi cập nhật.' };
  if (!old && args.thaoTacKho !== 'them') return { error: 'Không tìm thấy mặt hàng để cập nhật. Kiểm tra nhóm và mã hàng.' };
  if (!old && (!category || !code || !name || !text(args.donViTinh) || args.donGia == null))
    return { error: 'Thêm mới cần nhóm, mã, tên hàng, đơn vị tính và đơn giá.' };
  if (!old && new Set(scope.map(r => r.CategoryName)).size > 1) return { error: 'Cần ghi chính xác tên nhóm hàng.' };
  const payload = {
    CategoryName: old?.CategoryName ?? scope[0]?.CategoryName ?? category,
    Code: old?.Code ?? code, Name: old ? text(args.doiTenThanh) || old.Name : name, Unit: text(args.donViTinh) || old?.Unit,
    UnitPrice: args.donGia ?? old?.UnitPrice ?? 0, BeginningQty: args.tonDauKy ?? old?.BeginningQty ?? 0,
    ImportQty: args.nhapTrongKy ?? old?.ImportQty ?? 0, ExportQty: args.xuatTrongKy ?? old?.ExportQty ?? 0,
  };
  const error = stockValidationError(payload);
  if (error) return { error };
  const fields = (Object.keys(labels) as (keyof typeof labels)[]).map(key => ({
    key, label: labels[key], value: String(payload[key]), previousValue: old ? String(old[key]) : undefined,
    editable: key !== 'CategoryName' && key !== 'Code',
    inputType: typeof payload[key] === 'number' ? 'number' as const : 'text' as const,
  }));
  if (old && fields.every(f => f.value === f.previousValue)) return { error: STOCK_UNCHANGED };
  return { proposal: {
    id, target: 'hang-ton-kho', targetLabel: 'Hàng tồn kho', mode: old ? 'update' : 'create',
    title: (old ? 'Cập nhật ' : 'Thêm ') + payload.Code + ' · ' + payload.CategoryName,
    fields, payload, existingMeta: old ? { Id: old.Id, UpdatedAt: old.UpdatedAt } : undefined,
    status: 'pending', summary: null, error: null, createdAt: new Date().toISOString(),
  } };
}

export function stockValidationError(data: Record<string, unknown>) {
  if (!text(data.Name) || !text(data.Unit) || !text(data.CategoryName)) return 'Cần nhóm hàng, tên hàng và đơn vị tính.';
  for (const key of ['UnitPrice', 'BeginningQty', 'ImportQty', 'ExportQty'] as const) {
    const value = data[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return labels[key] + ' phải là số không âm.';
  }
}
