import { describe, it, expect, afterEach } from 'vitest';
import { buildShoppingChecklistXlsx } from '../shoppingChecklistExport';
import { DEFAULT_PRESET } from '../shoppingChecklist';
import { buildCorporateFinancialXlsx } from '../corporateFinancialExport';
import { createSampleCorporateProfile } from '../corporateFinancialDefaults';
import { buildPurchaseStatementXlsx, buildRetailInvoiceDocHtml } from '../inventoryExport';
import { buildDocumentPdfHtml } from '../documentPdfHtml';
import { loadLang } from '../i18n';

function readStoredEntry(zip: Uint8Array, entryName: string): string {
  const text = new TextDecoder('latin1').decode(zip);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  let headerAt = -1;
  for (let at = text.indexOf(entryName); at >= 0; at = text.indexOf(entryName, at + 1)) {
    if (at >= 30 && view.getUint32(at - 30, true) === 0x04034b50) {
      headerAt = at - 30;
      break;
    }
  }
  expect(headerAt).toBeGreaterThanOrEqual(0);
  const size = view.getUint32(headerAt + 18, true);
  const nameLen = view.getUint16(headerAt + 26, true);
  const start = headerAt + 30 + nameLen;
  return new TextDecoder('utf-8').decode(zip.subarray(start, start + size));
}

function getCellXfs(stylesXml: string): string[] {
  const cellXfs = stylesXml.slice(stylesXml.indexOf('<cellXfs'), stylesXml.indexOf('</cellXfs>'));
  return [...cellXfs.matchAll(/<xf [^>]+>/g)].map(m => m[0]);
}

describe('shoppingChecklistExport — nền đọc rõ và merge tiêu đề', () => {
  it('không dùng nền xanh đậm 1E3A8A/3B82F6 với chữ đen và có merge tiêu đề cả 2 sheet', () => {
    const bytes = buildShoppingChecklistXlsx(DEFAULT_PRESET);
    const styles = readStoredEntry(bytes, 'xl/styles.xml');
    const sheet1 = readStoredEntry(bytes, 'xl/worksheets/sheet1.xml');
    const sheet2 = readStoredEntry(bytes, 'xl/worksheets/sheet2.xml');

    expect(styles).not.toContain('FF1E3A8A');
    expect(styles).not.toContain('FF3B82F6');
    expect(sheet1).toContain('<mergeCell ref="A1:G1"/>');
    expect(sheet1).toContain('<mergeCell ref="A2:G2"/>');
    expect(sheet2).toContain('<mergeCell ref="A1:F1"/>');
    expect(sheet2).toContain('<mergeCell ref="A2:F2"/>');
  });
});

describe('corporateFinancialExport — không kẻ khung tiêu đề và chữ ký', () => {
  it('tiêu đề, thông tin doanh nghiệp và khối chữ ký dùng borderId="0"', () => {
    const profile = createSampleCorporateProfile();
    const bytes = buildCorporateFinancialXlsx(profile.b01a, profile.b02, profile.b01b);
    const xfs = getCellXfs(readStoredEntry(bytes, 'xl/styles.xml'));
    const sheet1 = readStoredEntry(bytes, 'xl/worksheets/sheet1.xml');

    for (const ref of ['A1', 'D1', 'C5']) {
      const m = sheet1.match(new RegExp(`<c r="${ref}" s="(\\d+)"`));
      expect(m, `ô ${ref}`).not.toBeNull();
      expect(xfs[Number(m![1])]).toContain('borderId="0"');
    }

    const sigMatch = sheet1.match(/<c r="A(\d+)" s="(\d+)"[^>]*><is><t[^>]*>NGƯỜI LẬP BIỂU<\/t>/);
    expect(sigMatch).not.toBeNull();
    expect(xfs[Number(sigMatch![2])]).toContain('borderId="0"');
  });
});

describe('inventoryExport — mảng rỗng và print-color-adjust', () => {
  it('buildPurchaseStatementXlsx với mảng rỗng không lệch hàng merge tổng cộng và chữ ký', () => {
    const bytes = buildPurchaseStatementXlsx([], {
      sellerName: 'NGUYỄN VĂN A',
      sellerAddress: 'TP.HCM',
      sellerBankAcc: '',
      sellerIdCard: '000000000000',
      buyerName: 'TRẦN THỊ B',
      buyerIdCard: '000000000001',
      buyerAddress: 'TP.HCM',
      statementDateStr: '2026-12-25',
    });
    const sheet = readStoredEntry(bytes, 'xl/worksheets/sheet1.xml');
    expect(sheet).toContain('<row r="15"><c r="A15"');
    expect(sheet).toContain('<mergeCell ref="A15:G15"/>');
    expect(sheet).toContain('<mergeCell ref="F17:H17"/>');
    expect(sheet).toContain('<mergeCell ref="A19:C19"/>');
    expect(sheet).toContain('<mergeCell ref="F19:H19"/>');
    expect(sheet).not.toContain('<mergeCell ref="A16:G16"/>');
  });

  it('buildRetailInvoiceDocHtml có print-color-adjust: exact', () => {
    const html = buildRetailInvoiceDocHtml([], {
      buyerName: 'Khách hàng A',
      buyerAddress: 'TP.HCM',
      shopName: 'Cửa hàng mẫu',
      invoiceDateStr: '25/12/2026',
    });
    expect(html).toContain('print-color-adjust: exact');
    expect(html).toContain('-webkit-print-color-adjust: exact');
  });
});

describe('documentPdfHtml & i18n an toàn', () => {
  const originalStorage = globalThis.localStorage;

  afterEach(() => {
    if (originalStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      (globalThis as unknown as { localStorage: Storage }).localStorage = originalStorage;
    }
  });

  it('buildDocumentPdfHtml có print-color-adjust: exact', () => {
    const html = buildDocumentPdfHtml('test', '<p>Nội dung</p>', 'times');
    expect(html).toContain('print-color-adjust: exact');
    expect(html).toContain('-webkit-print-color-adjust: exact');
  });

  it('loadLang trả về vi an toàn khi localStorage ném lỗi', () => {
    (globalThis as unknown as { localStorage: Partial<Storage> }).localStorage = {
      getItem: () => { throw new Error('SecurityError'); },
    };
    expect(loadLang()).toBe('vi');
  });
});
