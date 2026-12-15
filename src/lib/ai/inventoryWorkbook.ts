import * as XLSX from 'xlsx';
import { foldSearch } from '../textFold';

const columns = {
  nhomHang: ['ten nhom', 'nhom', 'nhom hang', 'nhom hang hoa', 'nganh hang', 'loai hang', 'nhom san pham'],
  maHang: ['ma', 'ma hang', 'ma hang hoa', 'ma mat hang', 'ma sp', 'ma san pham', 'sku', 'ma vat tu'],
  tenHang: ['ten hang', 'ten hang hoa', 'ten mat hang', 'ten san pham', 'ten sp', 'ten vat tu'],
  donViTinh: ['dvt', 'don vi tinh', 'don vi'],
  donGia: ['don gia', 'don gia vnd', 'don gia d', 'gia nhap', 'gia von'],
  tonDauKy: ['dau ky', 'ton dau ky', 'ton dk', 'ton dau', 'sl dau ky', 'sl ton dau ky', 'so luong dau ky'],
  nhapTrongKy: ['nhap', 'nhap kho', 'nhap trong ky', 'nhap ky', 'sl nhap', 'so luong nhap', 'sl nhap trong ky'],
  xuatTrongKy: ['xuat', 'xuat kho', 'xuat trong ky', 'xuat ky', 'sl xuat', 'so luong xuat', 'sl xuat trong ky'],
};
type Key = keyof typeof columns;
const keys = Object.keys(columns) as Key[];
const clean = (value: unknown) => foldSearch(String(value ?? '').replace(/₫/g, 'VND')).replace(/[^a-z0-9]+/g, ' ').trim();
export type StockInput = { source: string; nhomHang: string; maHang: string; tenHang: string; donViTinh: string;
  donGia?: number; tonDauKy?: number; nhapTrongKy?: number; xuatTrongKy?: number };

function numeric(value: unknown, source: string) {
  if (value == null || String(value).trim() === '') return undefined;
  const raw = String(value).trim();
  const number = typeof value === 'number' ? value :
    /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw) ? Number(raw.replaceAll('.', '').replace(',', '.')) :
    /^\d+([.,]\d+)?$/.test(raw) ? Number(raw.replace(',', '.')) : NaN;
  if (!Number.isFinite(number) || number < 0) throw new Error(source + ' có số liệu không hợp lệ (' + raw + ').');
  return number;
}

export function readStockWorkbook(bytes: ArrayBuffer | Uint8Array, filename: string): StockInput[] {
  const book = XLSX.read(bytes, { type: 'array', cellDates: true });
  const category = filename.match(/^Kiem_Ke_HTK_(?:Va_Cong_No_)?(.+)_\d{4}-\d\d-\d\d\.xlsx$/i)?.[1].replaceAll('_', ' ') ?? '';
  const result: StockInput[] = [];
  for (const sheetName of book.SheetNames) {
    const sheet = book.Sheets[sheetName];
    if (!sheet['!ref']) continue;
    const range = XLSX.utils.decode_range(sheet['!ref']);
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: true, defval: null });
    const header = rows.findIndex(row => {
      const names = row.map(clean);
      return [columns.maHang, columns.tenHang].some(list => names.some(n => list.includes(n)))
        && keys.slice(4).some(key => names.some(n => columns[key].includes(n)));
    });
    if (header < 0) continue;
    const names = rows[header].map(clean);
    if (names.some(n => ['ton kho', 'so luong ton', 'ton cuoi', 'ton cuoi ky', 'so luong'].includes(n))
      && !names.some(n => columns.tonDauKy.includes(n) || columns.nhapTrongKy.includes(n) || columns.xuatTrongKy.includes(n))) {
      throw new Error(sheetName + ' · Chưa xác định số lượng là tồn đầu kỳ, nhập hay xuất. Kiểm tra tiêu đề cột.');
    }
    const indexes = new Map<Key, number>();
    for (const key of keys) {
      names.forEach((n, i) => {
        if (!columns[key].includes(n)) return;
        if (indexes.has(key)) throw new Error(sheetName + ' có nhiều cột ' + n + '.');
        indexes.set(key, i);
      });
    }
    for (let i = header + 1; i < rows.length; i++) {
      const row = rows[i];
      const first = clean(row.find(v => v != null && String(v).trim()));
      if (!first || /^(tong cong|cong tong|tong)( hang ton kho)?$/.test(first) || (i === header + 1 && first === 'so luong')) continue;
      const source = sheetName + ' · dòng ' + (range.s.r + i + 1);
      function value(key: Key) {
        const col = indexes.get(key);
        if (col == null) return undefined;
        const cell = sheet[XLSX.utils.encode_cell({ r: range.s.r + i, c: range.s.c + col })];
        if (cell?.t === 'e' || (cell?.f && cell.v == null)) throw new Error(source + ' có công thức chưa tính được.');
        return key === 'maHang' && cell ? XLSX.utils.format_cell(cell) : row[col];
      }
      const str = (key: Key) => String(value(key) ?? '').trim();
      const num = (key: Key) => numeric(value(key), source);
      result.push({ source, nhomHang: str('nhomHang') || category, maHang: str('maHang'), tenHang: str('tenHang'),
        donViTinh: str('donViTinh'), donGia: num('donGia'), tonDauKy: num('tonDauKy'),
        nhapTrongKy: num('nhapTrongKy'), xuatTrongKy: num('xuatTrongKy') });
    }
  }
  return result;
}
