import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../escapeHtml';
import { buildBlogPostPrintHtml } from '../blog/printHtml';
import { buildDocumentPdfHtml } from '../documentPdfHtml';
import {
  buildDocumentHtml,
  buildGiayCamKetHtml,
  buildLeaseLandHtml,
  buildLeaseRoomHtml,
  buildLeaseWarehouseHtml,
  buildLoanContractHtml,
  type DocumentDraft,
} from '../documentHtml';
import { buildBm01Html } from '../../components/documents/registry/templates/bm01DeNghiGiaiNgan';
import { buildPurchaseStatementDocHtml, buildRetailInvoiceDocHtml } from '../inventoryExport';
import { buildEstimateDocHtml } from '../estimateExport';
import { buildStatementPrintHtml } from '../corporateFinancialExport';
import { buildShoppingChecklistPdfHtml } from '../shoppingChecklistExport';
import { sessionClients } from '../sessionOrigins';
import type { DepositContractData } from '../../types/documents';
import type { ShoppingPreset } from '../shoppingChecklist';

const SCRIPT_XSS = '<script>alert(1)</script>';
const IMG_XSS = '<img src=x onerror=alert(1)>';
const ESC_SCRIPT = '&lt;script&gt;alert(1)&lt;/script&gt;';
const ESC_IMG = '&lt;img src=x onerror=alert(1)&gt;';

function expectEscapedPayloads(html: string): void {
  expect(html).not.toMatch(/<script\b/i);
  expect(html).not.toMatch(/<img\b[^>]*onerror\s*=/i);
  expect(html).toContain(ESC_SCRIPT);
  expect(html).toContain(ESC_IMG);
}

function makeDeposit(payloadA: string, payloadB: string): DepositContractData {
  return {
    buyerTitle: 'Ông',
    buyerName: payloadA,
    buyerBirthYear: '1990',
    buyerCccd: payloadB,
    buyerCccdDate: '01/01/2020',
    buyerCccdPlace: payloadA,
    buyerAddress: payloadB,
    sellerTitle: 'Bà',
    sellerName: payloadB,
    sellerBirthYear: '1988',
    sellerCccd: payloadA,
    sellerCccdDate: '02/02/2021',
    sellerCccdPlace: payloadB,
    sellerAddress: payloadA,
    parcelNo: payloadA,
    mapSheetNo: payloadB,
    area: '100',
    areaInWords: payloadA,
    parcelAddress: payloadB,
    urbanResidentialArea: '80',
    perennialCropArea: '20',
    certificateNo: payloadA,
    certificateBookNo: payloadB,
    certificateIssuer: payloadA,
    certificateDate: '03/03/2022',
    transferPrice: '1.000.000.000',
    deposit1: '100.000.000',
    payment2: '900.000.000',
    incomeTaxBy: 'B',
    registrationTaxBy: 'A',
    signPlace: payloadA,
    signDate: '2026-04-01',
  };
}

function makeDraft(): DocumentDraft {
  return {
    mbContractDate: '2026-04-01',
    mbPartyAName: SCRIPT_XSS,
    mbPartyACccd: IMG_XSS,
    mbPartyACccdDate: '01/01/2020',
    mbPartyAAddress: SCRIPT_XSS,
    mbPartyBName: IMG_XSS,
    mbPartyBCccd: SCRIPT_XSS,
    mbPartyBCccdDate: '02/02/2020',
    mbPartyBAddress: IMG_XSS,
    mbLocation: SCRIPT_XSS,
    mbStartDate: '2026-04-01',
    mbEndDate: '2027-04-01',
    mbMonthlyPrice: '15.000.000',
    mbDepositAmount: '30.000.000',
    lhFloors: '2',
    lhLandArea: '80',
    lhHouseArea: '140',
    lhHandoverDate: '2026-04-01',
    lhPaymentDay: '05',
    constContractDate: '2026-04-01',
    constPartyAName: SCRIPT_XSS,
    constPartyACccd: IMG_XSS,
    constPartyAAddress: SCRIPT_XSS,
    constPartyBName: IMG_XSS,
    constPartyBCccd: SCRIPT_XSS,
    constSiteAddress: IMG_XSS,
    constStartDate: '2026-04-01',
    constEndDate: '2026-08-01',
    constTotalPrice: '500.000.000',
    constDepositStage1: '100.000.000',
    constStage2Amount: '400.000.000',
    constWarrantyMonths: '12',
    constItems: [
      { id: '1', name: SCRIPT_XSS, unit: IMG_XSS, quantity: 1, price: 1_000_000, note: IMG_XSS },
    ],
    saleContractDate: '2026-04-01',
    saleBuyerName: SCRIPT_XSS,
    saleBuyerAddress: IMG_XSS,
    saleSellerName: IMG_XSS,
    saleSellerCccd: SCRIPT_XSS,
    saleSellerCccdDate: '01/01/2021',
    deposit: makeDeposit(SCRIPT_XSS, IMG_XSS),
    saleSellerCccdPlace: IMG_XSS,
    salePayMethod: 'transfer',
    saleBankOwner: SCRIPT_XSS,
    saleBankAccNo: IMG_XSS,
    saleBankName: SCRIPT_XSS,
    saleBankBranch: IMG_XSS,
    salePaymentStage1: '50.000.000',
    saleItems: [
      { id: '1', name: SCRIPT_XSS, unit: IMG_XSS, quantity: 2, price: 100_000 },
    ],
    payMethodType: 'transfer',
    payCashName: SCRIPT_XSS,
    payCashCccd: IMG_XSS,
    payCashCccdDate: '01/01/2021',
    payCashCccdPlace: SCRIPT_XSS,
    payBankOwner: SCRIPT_XSS,
    payBankAccNo: IMG_XSS,
    payBankName: SCRIPT_XSS,
    payBankBranch: IMG_XSS,
    payStages: [
      { id: '1', stageName: SCRIPT_XSS, amount: '50.000.000', status: 'current' },
    ],
    constDurationMonths: '04 tháng',
    lhTermLabel: '12 tháng',
  };
}

describe('escapeHtml', () => {
  it('escape đủ 5 ký tự đặc biệt HTML và xử lý null/undefined', () => {
    expect(escapeHtml(`<a href="x" title='y'>a & b</a>`)).toBe(
      '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;a &amp; b&lt;/a&gt;'
    );
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('chống Stored/Print XSS trên Blog print và DocumentPreview PDF', () => {
  it('Blog print escape title, category, authorName và content', () => {
    const html = buildBlogPostPrintHtml({
      title: SCRIPT_XSS,
      category: IMG_XSS,
      authorName: SCRIPT_XSS,
      updatedAt: '2026-04-01T00:00:00Z',
      content: `# ${SCRIPT_XSS}\n\n${IMG_XSS}`,
    });
    expectEscapedPayloads(html);
  });

  it('DocumentPreview PDF wrapper escape filename trong thẻ title', () => {
    const html = buildDocumentPdfHtml(`</title>${SCRIPT_XSS}${IMG_XSS}`, '<p>An toàn</p>', 'original');
    expectEscapedPayloads(html);
  });
});

describe('chống XSS trên documentHtml.ts', () => {
  it('buildGiayCamKetHtml escape thông tin người cam kết', () => {
    const html = buildGiayCamKetHtml({
      hoTen: SCRIPT_XSS,
      cccd: IMG_XSS,
      ngayCap: SCRIPT_XSS,
      noiCap: IMG_XSS,
      ngayLap: '2026-04-01',
    });
    expectEscapedPayloads(html);
  });

  it('buildLeaseRoomHtml, buildLeaseWarehouseHtml, buildLoanContractHtml, buildLeaseLandHtml escape dữ liệu các bên', () => {
    const partyA = { name: SCRIPT_XSS, cccd: IMG_XSS, address: SCRIPT_XSS, cccdPlace: IMG_XSS };
    const partyB = { name: IMG_XSS, cccd: SCRIPT_XSS, address: IMG_XSS, cccdPlace: SCRIPT_XSS };

    expectEscapedPayloads(buildLeaseRoomHtml({ partyA, partyB, location: SCRIPT_XSS, coTenants: IMG_XSS }));
    expectEscapedPayloads(buildLeaseWarehouseHtml({ partyA, partyB, warehouseAddress: IMG_XSS, signPlace: SCRIPT_XSS }));
    expectEscapedPayloads(buildLoanContractHtml({ partyA, partyB, location: SCRIPT_XSS, loanPurpose: IMG_XSS }));
    expectEscapedPayloads(buildLeaseLandHtml({ partyA, partyB, contractNo: SCRIPT_XSS, landAddress: IMG_XSS }));
  });

  it('buildDocumentHtml escape tất cả mẫu hợp đồng chính', () => {
    const draft = makeDraft();
    const templates = [
      'lease_mb',
      'deposit',
      'lease_house',
      'construction',
      'const_estimate',
      'sale_contract',
      'payment_request_sale',
    ] as const;

    for (const tpl of templates) {
      const html = buildDocumentHtml(tpl, draft);
      expectEscapedPayloads(html);
    }
  });
});

describe('chống XSS trên BM01 Giấy đề nghị giải ngân', () => {
  it('escape dữ liệu khách hàng cá nhân/tổ chức và phương thức giải ngân', () => {
    const htmlTransfer = buildBm01Html(undefined, {
      customerType: 'married',
      name1: SCRIPT_XSS,
      cif1: IMG_XSS,
      cccd1: SCRIPT_XSS,
      name2: IMG_XSS,
      branchName: SCRIPT_XSS,
      docPlace: IMG_XSS,
      loanContractNo: SCRIPT_XSS,
      disbursementMethod: 'transfer',
      transferAccOwner: IMG_XSS,
      transferBankName: SCRIPT_XSS,
      transferPurpose: IMG_XSS,
      feeAccNo: SCRIPT_XSS,
    });
    expectEscapedPayloads(htmlTransfer);
    expect(htmlTransfer).toContain('<strong>&lt;script&gt;alert(1)&lt;/script&gt;</strong>');

    const htmlOrgCash = buildBm01Html(undefined, {
      customerType: 'org',
      orgName: SCRIPT_XSS,
      orgRegNo: IMG_XSS,
      repName: SCRIPT_XSS,
      repPosition: IMG_XSS,
      disbursementMethod: 'cash',
      cashReceiverName: SCRIPT_XSS,
      cashReceiverCccd: IMG_XSS,
      cashPurpose: SCRIPT_XSS,
    });
    expectEscapedPayloads(htmlOrgCash);
  });
});

describe('chống XSS trên các trình xuất HTML (inventory, estimate, BCTC, shopping)', () => {
  it('inventoryExport escape bảng kê mua bán và hóa đơn bán lẻ', () => {
    const statementHtml = buildPurchaseStatementDocHtml(
      [{ id: '1', dateStr: '01/04/2026', itemName: SCRIPT_XSS, unit: IMG_XSS, qty: 2, unitPrice: 50_000, note: IMG_XSS }],
      {
        sellerName: SCRIPT_XSS,
        sellerAddress: IMG_XSS,
        sellerBankAcc: '',
        sellerIdCard: '',
        buyerName: IMG_XSS,
        buyerIdCard: '',
        buyerAddress: SCRIPT_XSS,
        statementDateStr: '01/04/2026',
        paymentMethod: 'transfer',
        customStkText: IMG_XSS,
      }
    );
    expectEscapedPayloads(statementHtml);

    const invoiceHtml = buildRetailInvoiceDocHtml(
      [{ id: '1', itemName: SCRIPT_XSS, unit: IMG_XSS, qty: 1, unitPrice: 100_000 }],
      { shopName: SCRIPT_XSS, buyerName: IMG_XSS, buyerAddress: SCRIPT_XSS, invoiceDateStr: IMG_XSS }
    );
    expectEscapedPayloads(invoiceHtml);
  });

  it('estimateExport escape tiêu đề, hạng mục, ghi chú và người lập', () => {
    const html = buildEstimateDocHtml({
      sheetTitle: SCRIPT_XSS,
      creatorTitle: IMG_XSS,
      creatorName: SCRIPT_XSS,
      items: [{ id: '1', name: SCRIPT_XSS, unit: IMG_XSS, quantity: 3, price: 100_000, note: IMG_XSS }],
    });
    expectEscapedPayloads(html);
  });

  it('corporateFinancialExport escape tên công ty, MST, địa chỉ và chỉ tiêu BCTC', () => {
    const html = buildStatementPrintHtml(
      SCRIPT_XSS,
      'B 01a - DNNVV',
      IMG_XSS,
      SCRIPT_XSS,
      IMG_XSS,
      { companyName: SCRIPT_XSS, taxCode: IMG_XSS, address: SCRIPT_XSS, periodYear: 2026 },
      [{ id: '1', code: IMG_XSS, name: SCRIPT_XSS, note: IMG_XSS, currentPeriod: 1_000, previousPeriod: 500 }]
    );
    expectEscapedPayloads(html);
  });

  it('shoppingChecklistExport escape tên tầng, tên phòng, tên vật dụng và đơn vị', () => {
    const preset: ShoppingPreset = {
      id: 'p1',
      name: SCRIPT_XSS,
      createdAt: '2026-04-01',
      updatedAt: '2026-04-01',
      floors: [
        {
          id: 'f1',
          name: SCRIPT_XSS,
          rooms: [
            {
              id: 'r1',
              name: IMG_XSS,
              items: [{ id: 'i1', name: SCRIPT_XSS, unit: IMG_XSS, quantity: 1, unitPrice: 200_000 }],
            },
          ],
        },
      ],
    };
    const html = buildShoppingChecklistPdfHtml(preset);
    expectEscapedPayloads(html);
  });
});

describe('HTTP Security Headers trong vercel.json', () => {
  it('cấu hình đủ security headers và cho phép đúng các origin sessionClients trên session.html', () => {
    const vercel = JSON.parse(
      readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8')
    ) as { headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }> };

    const globalRule = vercel.headers.find(h => h.source === '/(.*)');
    const nonSessionRule = vercel.headers.find(h => h.source === '/((?!src/session\\.html$|session\\.html$).*)');
    const sessionRule = vercel.headers.find(h => h.source === '/src/session.html');
    const sessionAliasRule = vercel.headers.find(h => h.source === '/session.html');

    expect(globalRule).toBeDefined();
    expect(nonSessionRule).toBeDefined();
    expect(sessionRule).toBeDefined();
    expect(sessionAliasRule).toBeDefined();

    const headerMap = (list: Array<{ key: string; value: string }>) =>
      Object.fromEntries(list.map(h => [h.key, h.value]));

    const globalHeaders = headerMap(globalRule!.headers);
    expect(globalHeaders['X-Content-Type-Options']).toBe('nosniff');
    expect(globalHeaders['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(globalHeaders['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
    expect(globalHeaders['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(globalHeaders['X-Frame-Options']).toBeUndefined();

    const nonSessionHeaders = headerMap(nonSessionRule!.headers);
    expect(nonSessionHeaders['X-Frame-Options']).toBe('DENY');

    for (const rule of [sessionRule!, sessionAliasRule!]) {
      const csp = headerMap(rule.headers)['Content-Security-Policy'];
      expect(csp).not.toContain("frame-ancestors 'none'");
      for (const origin of sessionClients) {
        expect(csp).toContain(origin);
      }
    }
  });
});
