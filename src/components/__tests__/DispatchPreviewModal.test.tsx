// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { DispatchDocument } from '../../types/dispatch';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';

vi.mock('../../lib/dispatch/dispatchStorage', () => ({
  resolveFileDownloadUrl: vi.fn(async () => 'blob:tep-gia'),
}));
const ai = vi.hoisted(() => vi.fn());
const customers = vi.hoisted(() => vi.fn());
vi.mock('../../lib/ai/geminiJson', () => ({ generateJsonFromAttachment: ai }));
vi.mock('../../lib/api/customerApi', () => ({ fetchCustomersStrictAPI: customers }));

import { DispatchPreviewModal } from '../dispatch/DispatchPreviewModal';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  ai.mockReset();
  customers.mockReset();
});

const doc = (fileName: string, fileType: string): DispatchDocument => ({
  id: 'd1', documentNumber: 'X', title: fileName, documentType: 'khac', issuer: 'Kho lưu trữ', documentDate: '', receivedDate: '',
  customerId: null, fileName, fileSize: 2048, fileType, fileUrl: '', storageProvider: 'drive', createdAt: '', updatedAt: '',
});

function mo(d: DispatchDocument) {
  return render(<DispatchPreviewModal document={d} isOpen onClose={() => {}} onOpenAiChat={() => {}} />);
}

describe('DispatchPreviewModal theo loại tệp', () => {
  it('quét PDF trên 12 MB và ưu tiên xếp loại ghi trên chứng thư', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob(['%PDF-1.7', new Uint8Array(13_000_000)]) })));
    const fields = {
      assetCode: 'TS-99', assetType: 'Bất động sản đất ở', address: 'ts-99 - 72 Bạch Đằng - Phường Bình Thạnh',
      appraisedValue: 5_067_000_000, appraisalDate: '2026-04-14', tenorMonths: 12,
    };
    ai.mockResolvedValue(JSON.stringify({ fullName: 'PHAM MINH AN', multipleCustomers: false, newAddresses: ['Phường An Phú'], validityStartDate: '10/02/2026', assetGrade: 'BĐS - LOAI 1', ...fields }));
    customers.mockResolvedValue([{ Id: 99, FullName: 'Phạm Minh An', CifKh: '000001' }]);
    const Destination = () => <output>{JSON.stringify(useLocation().state.archiveAppraisal)}</output>;
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<DispatchPreviewModal document={{ ...doc('dinh-gia.pdf', 'application/pdf'), fileId: 'drive-pdf', fileSize: 13_000_008 }} isOpen onClose={() => {}} canRecognizeCustomer canAttachAppraisal />} />
          <Route path="/customers/99/collaterals" element={<Destination />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByTitle('Bản xem trước PDF');
    fireEvent.click(screen.getByRole('button', { name: 'AI nhận diện khách hàng' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Đưa vào Định giá TSBĐ' }, { timeout: 5000 }));
    expect(ai).toHaveBeenCalledWith(expect.objectContaining({
      attachment: expect.objectContaining({ size: 13_000_008, mimeType: 'application/pdf' }),
    }));
    expect(JSON.parse(screen.getByRole('status').textContent ?? '')).toMatchObject({
      ...fields, assetType: 'Loại 1', address: '72 Bạch Đằng - Phường Bình Thạnh', appraisalDate: '2026-02-10',
      customerId: 99, newAddress: 'Phường An Phú',
    });
  });
  it.each([
    ['khớp tên không dấu', [{ FullName: 'Phạm Minh An', CifKh: '000001' }], {}, /Khách hàng gợi ý/],
    ['trùng họ tên', [{ FullName: 'Phạm Minh An' }, { FullName: 'Phạm Minh Ân' }], {}, /Chưa xác định được một hồ sơ duy nhất/],
    ['CIF không khớp số giấy tờ', [{ FullName: 'Phạm Minh An', CifKh: '000001', NationalId: '012345678901' }], { cif: '000001', nationalId: '012345678902' }, /không khớp/],
  ])('AI đọc tệp đang mở và báo %s', async (_label, rows, identifiers, outcome) => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true, blob: async () => new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
    })));
    ai.mockResolvedValue(JSON.stringify({ fullName: 'PHAM MINH AN', multipleCustomers: false, newAddresses: ['Phường An Phú'], ...identifiers }));
    customers.mockResolvedValue(rows);
    render(<DispatchPreviewModal document={doc('dinh-gia.pdf', 'application/pdf')} isOpen onClose={() => {}} canRecognizeCustomer />);
    await screen.findByTitle('Bản xem trước PDF');
    fireEvent.click(screen.getByRole('button', { name: 'AI nhận diện khách hàng' }));
    expect(await screen.findByText(outcome, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Phường An Phú')).toBeTruthy();
    expect(ai).toHaveBeenCalledWith(expect.objectContaining({
      attachment: expect.objectContaining({ name: 'dinh-gia.pdf', mimeType: 'application/pdf' }),
      prompt: expect.stringContaining('Khách hàng vay'),
    }));
  });

  it('báo lỗi đọc tệp trong bản xem trước', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 })));
    render(<DispatchPreviewModal document={doc('dinh-gia.pdf', 'application/pdf')} isOpen onClose={() => {}} canRecognizeCustomer />);
    await screen.findByTitle('Bản xem trước PDF');
    fireEvent.click(screen.getByRole('button', { name: 'AI nhận diện khách hàng' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Không đọc được tệp (403).');
    expect(ai).not.toHaveBeenCalled();
  });

  it('ảnh gif hiện như ảnh', async () => {
    mo(doc('chup.gif', 'image/gif'));
    expect(await screen.findByRole('img')).toBeTruthy();
  });

  it.each([
    ['ho-so.zip', 'application/zip'],
    ['setup.exe', 'application/vnd.microsoft.portable-executable'],
    ['ho-so.7z', 'application/x-7z-compressed'],
  ])('%s: báo không xem trước được, có nút tải, không có AI', async (name, mime) => {
    mo(doc(name, mime));
    expect(await screen.findByText('Định dạng này không xem trước được. Hãy tải tệp về để mở trên máy tính.')).toBeTruthy();
    expect(screen.queryByText('Hỏi đáp AI')).toBeNull();
    expect(screen.getAllByRole('button', { name: /Tải/ }).length).toBeGreaterThan(0);
  });

  it('tài liệu Word có hỏi đáp AI', async () => {
    mo(doc('to-trinh.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
    expect(await screen.findByText('Hỏi đáp AI')).toBeTruthy();
  });

  it('không còn cột thông tin hành chính hay tóm tắt dựa trên tên tệp; tiêu đề phụ chỉ nêu cái có thật', async () => {
    mo({ ...doc('bao-cao.pdf', 'application/pdf'), documentNumber: '' });
    expect(await screen.findByTitle('Bản xem trước PDF')).toBeTruthy();
    expect(screen.queryByText('Thông tin hành chính')).toBeNull();
    expect(screen.queryByText('Cơ quan ban hành')).toBeNull();
    expect(screen.queryByText(/Không có số/)).toBeNull();
    expect(screen.getByText('bao-cao.pdf • 2.00 KB')).toBeTruthy();
  });

  it('có số hiệu thì hiện số hiệu; Esc hoặc bấm nền tối để đóng', async () => {
    const onClose = vi.fn();
    const { container } = render(<DispatchPreviewModal document={doc('qd.pdf', 'application/pdf')} isOpen onClose={onClose} />);
    expect(await screen.findByText('Số: X • qd.pdf • 2.00 KB')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(container.firstChild as Element);
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
