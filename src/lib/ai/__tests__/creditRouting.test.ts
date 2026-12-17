import { expect, it, vi } from 'vitest';
import { inspectCreditFile } from '../creditRouting';
import { generateJsonFromAttachment } from '../geminiJson';

vi.mock('../geminiJson', () => ({ generateJsonFromAttachment: vi.fn() }));

const scan = { name: 'scan.pdf', mimeType: 'application/pdf', size: 3, base64Data: 'YWJj', id: 'a' };

it.each(['identity', 'valuation', 'proposal', 'contract', 'other'])('phân loại ảnh quét tên chung theo nội dung %s', async kind => {
  vi.mocked(generateJsonFromAttachment).mockResolvedValueOnce(JSON.stringify({ kind, action: 'draft' }));
  expect((await inspectCreditFile('', scan, 'test'))?.detectedKind).toBe(kind === 'other' ? undefined : kind);
  expect(generateJsonFromAttachment).toHaveBeenCalledWith(expect.objectContaining({ attachment: scan }));
});

it('tôn trọng yêu cầu tóm tắt và nhận lệnh cập nhật hồ sơ', async () => {
  const file = { ...scan, name: 'PL_PHAP LY KHACHHANG.pdf' };
  expect(await inspectCreditFile('tóm tắt', file, 'test')).toBeUndefined();
  expect(await inspectCreditFile('lưu vào danh sách KH', file, 'test')).toBe(file);
});

it('đưa lời nhắn tự nhiên và tệp cho AI xác định nghiệp vụ', async () => {
  const message = 'Bộ này còn thiếu gì trong danh sách thì điền giúp tôi để tôi duyệt';
  vi.mocked(generateJsonFromAttachment).mockResolvedValueOnce(JSON.stringify({ action: 'draft', kind: 'contract' }));
  const input = await inspectCreditFile(message, scan, 'test');
  expect(input).toMatchObject({ request: message, detectedKind: 'contract', name: scan.name });
  expect(generateJsonFromAttachment).toHaveBeenLastCalledWith(expect.objectContaining({ prompt: expect.stringContaining(message) }));
});

it('hỏi về cách cập nhật thì trả lời dù có từ khóa HĐTD', async () => {
  vi.mocked(generateJsonFromAttachment).mockResolvedValueOnce(JSON.stringify({ action: 'answer', kind: 'contract' }));
  expect(await inspectCreditFile('Cập nhật HĐTD này có ảnh hưởng đến dư nợ không?', { ...scan, name: 'CTD_HDTD.pdf' }, 'test')).toBeUndefined();
});

it('đọc danh sách nhiều khách hàng khi yêu cầu cập nhật bảng tính', async () => {
  const file = { ...scan, id: 'sheet_1', name: 'DS.xlsx', textData: 'CIF,Tên\n001,An\n01,An' };
  vi.mocked(generateJsonFromAttachment).mockResolvedValueOnce(JSON.stringify({ action: 'draft', kind: 'identity' }));
  expect((await inspectCreditFile('cập nhật danh sách KH', file, 'test'))?.detectedKind).toBe('identity');
  await expect(inspectCreditFile('cập nhật KH', { ...file, textData: 'Đã cắt bớt dữ liệu' }, 'test')).rejects.toThrow('chia nhỏ');
});
