import { routeCreditFiles } from '../creditRouting';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { preparePdf, startPdfIndex } from '../pdfAttachments';
import { relevantPages, requestedPages } from '../pdfSelection';

const indexPdf = vi.hoisted(() => vi.fn());
const scanForSearch = vi.hoisted(() => vi.fn());
vi.mock('../pdfOcr', () => ({ scanForSearch }));
vi.mock('../pdfIndex', () => ({ indexPdf }));

function indexed(text: string) {
  return { text, needsOriginal: !text };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('Chọn trang PDF', () => {
  it('giữ thứ tự gốc và bỏ số trang lặp', () => {
    expect(requestedPages('Trang 5, 2 đến 4 và 5', 6)).toEqual([2, 3, 4, 5]);
    expect(requestedPages('Từ trang 2 đến trang 4', 6)).toEqual([2, 3, 4]);
    expect(requestedPages('Trang 2 và trang 4', 6)).toEqual([2, 4]);
  });

  it('giữ toàn bộ nếu phạm vi không rõ, sai hoặc cần tổng hợp', () => {
    for (const q of ['Trang 0', 'Trang 3-1', 'Trang 4', 'Tóm tắt toàn bộ từ trang 1', 'Tìm mã hồ sơ']) {
      expect(relevantPages(q, ['a', 'b', 'c'])).toEqual([1, 2, 3]);
    }
  });

  it('giữ trang lân cận và cả trang scan chưa biết nội dung', () => {
    const pages = ['a', 'b', 'Tài sản thế chấp', 'd', 'e', ''];
    expect(relevantPages('Tìm “the chap”', pages)).toEqual([2, 3, 4, 6]);
    expect(relevantPages('Tìm tài sản', pages)).toEqual([2, 3, 4, 6]);
    expect(relevantPages('So sánh “thế chấp” và “tín chấp”', pages)).toHaveLength(6);
  });
});

async function fixture() {
  vi.stubGlobal('Worker', class {});
  const pdf = await PDFDocument.create();
  for (let n = 1; n <= 6; n++) pdf.addPage([100 + n, 200]).drawText(String(n));
  const base64Data = await pdf.saveAsBase64();
  return { id: '1', name: 'a.pdf', size: base64Data.length, mimeType: 'application/pdf', base64Data };
}

describe('Chuẩn bị PDF cho trợ lý', () => {
  it('giữ bản gốc sau 15 giây và dùng chỉ mục nền ở lượt sau', async () => {
    const file = await fixture();
    const pages = Array.from({ length: 6 }, () => ({ text: '', scan: true, needsOriginal: true }));
    indexPdf.mockResolvedValueOnce(pages);
    let finishScan!: (items: typeof pages) => void;
    let signalStart!: () => void;
    const pending = new Promise<typeof pages>(resolve => { finishScan = resolve; });
    const started = new Promise<void>(resolve => { signalStart = resolve; });
    scanForSearch.mockImplementationOnce(() => {
      signalStart();
      return pending;
    });
    vi.stubGlobal('document', {});
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const first = preparePdf(file, 'Tìm “nguồn trả nợ”');
      await started;
      await vi.advanceTimersByTimeAsync(15000);
      expect(await first).toEqual([file]);
      finishScan(pages.map((page, i) => ({ ...page, searchable: i !== 5, text: i === 1 ? 'Nguồn trả nợ' : 'Khác' })));
      await vi.advanceTimersByTimeAsync(0);
      vi.useRealTimers();
      const [label] = await preparePdf(file, 'Tìm “nguồn trả nợ”');
      expect(label.textData).toContain('trang 1, 2, 3, 6 của bản gốc');
      expect(scanForSearch).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('dùng lại chỉ mục, đổi trang theo câu hỏi, tách biệt hai tệp cùng tên', async () => {
    const file = await fixture();
    indexPdf.mockResolvedValue(['a','b','c','d','e','f'].map(indexed));
    startPdfIndex(file);
    const first = await preparePdf(file, 'Trang 1');
    const second = await preparePdf(file, 'Trang 2');
    expect(first[0].textData).toContain('[Trang 1]');
    expect(second[0].textData).toContain('[Trang 2]');
    expect(second[0].base64Data).toBe('');
    expect(indexPdf).toHaveBeenCalledTimes(1);
    await preparePdf({ ...file }, 'Trang 3');
    expect(indexPdf).toHaveBeenCalledTimes(2);
  });

  it('tách đúng trang ảnh và đánh số theo bản gốc', async () => {
    const file = await fixture();
    indexPdf.mockResolvedValue(['a','','c','d','','f'].map(indexed));
    const [text, image] = await preparePdf(file, 'Tóm tắt toàn bộ');
    expect(text.textData).toContain('2, 5');
    expect(text.textData).toContain('[Trang 6]');
    const pdf = await PDFDocument.load(image.base64Data);
    expect(pdf.getPages().map(p => p.getWidth())).toEqual([102, 105]);
    expect((await preparePdf(file, 'Kiểm tra chữ ký'))[0]).toBe(file);
  });

  it('giữ bản gốc khi không đọc được hoặc toàn bộ là ảnh', async () => {
    indexPdf.mockRejectedValueOnce(new Error('invalid')).mockResolvedValueOnce(['', ''].map(indexed));
    for (const file of [await fixture(), await fixture()]) {
      expect(await preparePdf(file, 'Tóm tắt')).toEqual([file]);
    }
  });
});

it('nhận tờ trình theo tiêu đề PDF có logo và giữ ảnh để đọc', async () => {
  const file = await fixture();
  indexPdf.mockImplementationOnce(async (_, heading) => {
    heading('TỜ TRÌNH THẨM ĐỊNH VÀ PHÊ DUYỆT CẤP TÍN DỤNG');
    return [indexed('')];
  });
  expect(await routeCreditFiles('', [file])).toBe(true);
  expect(await preparePdf(file, '')).toEqual([file]);
  expect(indexPdf).toHaveBeenCalledTimes(1);
});

it('ưu tiên yêu cầu của người dùng và đọc tiêu đề Word', async () => {
  const file = { ...await fixture(), textData: 'TỜ TRÌNH CẤP TÍN DỤNG', name: 'ho-so.docx' };
  expect(await routeCreditFiles('', [file])).toBe(true);
  expect(await routeCreditFiles('Quét tờ trình cấp tín dụng', [file])).toBe(true);
  expect(await routeCreditFiles('Đừng quét tờ trình cấp tín dụng', [file])).toBe(false);
  expect(await routeCreditFiles('Tóm tắt tờ trình cấp tín dụng', [file])).toBe(false);
  expect(await routeCreditFiles('', [{ ...file, textData: 'THÔNG BÁO LÃI SUẤT' }])).toBe(false);
  expect(await routeCreditFiles('Quét', [{ ...file, name: 'scan.pdf', textData: '', base64Data: '' }])).toBe(true);
});
