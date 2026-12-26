import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  fetchPurchaseStatementsDb, savePurchaseStatementDb, deletePurchaseStatementDb,
  fetchRetailInvoicesDb, saveRetailInvoiceDb, deleteRetailInvoiceDb,
  type SavedPurchaseStatement, type SavedRetailInvoice,
} from '../statementDb';
import { clearAllLocalPiiCaches, scopedCacheKey, setActiveCacheUserId } from '../localCacheScope';

const dbMock = vi.hoisted(() => ({
  mode: 'offline' as 'offline' | 'online',
  rows: [] as Record<string, unknown>[],
  upsertPayloads: [] as Record<string, unknown>[],
  deleteRows: [] as Record<string, unknown>[],
  upsertError: null as { message: string } | null,
  deleteError: null as { message: string } | null,
}));

vi.mock('../supabase', () => {
  const dbError = { message: 'CSDL khong kha dung trong moi truong test' };
  const makeFrom = () => {
    let op: 'select' | 'delete' = 'select';
    const chain: any = {
      select: () => {
        if (op === 'delete') {
          if (dbMock.mode === 'offline') return Promise.resolve({ data: null, error: dbError });
          if (dbMock.deleteError) return Promise.resolve({ data: null, error: dbMock.deleteError });
          return Promise.resolve({ data: dbMock.deleteRows, error: null });
        }
        return chain;
      },
      order: () => chain,
      range: () => {
        if (dbMock.mode === 'offline') return Promise.resolve({ data: null, error: dbError });
        return Promise.resolve({ data: dbMock.rows, error: null });
      },
      delete: () => {
        op = 'delete';
        return chain;
      },
      eq: () => chain,
      upsert: (payload: Record<string, unknown>) => {
        dbMock.upsertPayloads.push(payload);
        if (dbMock.mode === 'offline') return Promise.resolve({ data: null, error: dbError });
        if (dbMock.upsertError) return Promise.resolve({ data: null, error: dbMock.upsertError });
        return Promise.resolve({ data: [payload], error: null });
      },
    };
    return chain;
  };
  return {
    supabase: {
      from: () => makeFrom(),
    },
  };
});

describe('statementDb store, schema parity and Supabase fallback', () => {
  const store: Record<string, string> = {};

  beforeEach(() => {
    for (const k in store) delete store[k];
    dbMock.mode = 'offline';
    dbMock.rows = [];
    dbMock.upsertPayloads = [];
    dbMock.deleteRows = [];
    dbMock.upsertError = null;
    dbMock.deleteError = null;
    setActiveCacheUserId(null);
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { for (const k in store) delete store[k]; },
      get length() { return Object.keys(store).length; },
      key: (i: number) => Object.keys(store)[i] ?? null,
    };
  });

  afterEach(() => {
    setActiveCacheUserId(null);
    vi.restoreAllMocks();
  });

  it('should save and fetch Purchase Statements locally on DB fallback', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const stmt: SavedPurchaseStatement = {
      id: 'stmt-test-1',
      sellerInfo: {
        sellerName: 'Nguyễn Văn B',
        sellerAddress: 'Tây Ninh',
        sellerBankAcc: 'STK: 12345678',
        sellerIdCard: '079188291029',
        buyerName: 'Trần Thị A',
        buyerIdCard: '079188001122',
        statementDateStr: '2026-08-13',
      },
      items: [
        { id: '1', dateStr: '13/08/2026', itemName: 'Lúa Jasmine 85', unit: 'Tấn', qty: 5, unitPrice: 8500000 },
      ],
      statementDate: '2026-08-13',
    };

    const saveRes = await savePurchaseStatementDb(stmt);
    expect(saveRes.syncedToServer).toBe(false);
    const list = await fetchPurchaseStatementsDb();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].sellerInfo.sellerName).toBe('Nguyễn Văn B');

    const delRes = await deletePurchaseStatementDb('stmt-test-1');
    expect(delRes.syncedToServer).toBe(false);
    const updated = await fetchPurchaseStatementsDb();
    expect(updated.find(s => s.id === 'stmt-test-1')).toBeFalsy();
  });

  it('should save and fetch Retail Invoices locally on DB fallback', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const inv: SavedRetailInvoice = {
      id: 'inv-test-1',
      invoiceNo: 'HD001',
      invoiceDate: '2026-08-13',
      headerInfo: {
        buyerName: 'Chị Hoa',
        buyerAddress: 'Hà Nội',
        shopName: 'Cửa hàng Mỹ Phẩm',
        invoiceDateStr: '2026-08-13',
      },
      items: [
        { id: '1', itemName: 'Son môi YSL', unit: 'Thỏi', qty: 2, unitPrice: 850000 },
      ],
    };

    await saveRetailInvoiceDb(inv);
    const list = await fetchRetailInvoicesDb();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].headerInfo.buyerName).toBe('Chị Hoa');

    await deleteRetailInvoiceDb('inv-test-1');
    const updated = await fetchRetailInvoicesDb();
    expect(updated.find(i => i.id === 'inv-test-1')).toBeFalsy();
  });

  it('savePurchaseStatementDb giữ đủ 6 trường ngân hàng & địa chỉ mua và đọc lại đầy đủ từ DB', async () => {
    dbMock.mode = 'online';
    const stmt: SavedPurchaseStatement = {
      id: 'stmt-full-1',
      sellerInfo: {
        sellerName: 'Nguyễn Văn Bán',
        sellerAddress: 'Long An',
        sellerBankAcc: 'STK: 999888777 - VCB',
        sellerIdCard: '080123456789',
        buyerName: 'Công ty Mua',
        buyerIdCard: '079000111222',
        buyerAddress: '123 Lê Lợi, Q1, TP.HCM',
        bankAccNo: '999888777',
        bankName: 'Vietcombank',
        bankBranch: 'CN Tân Định',
        bankOwner: 'NGUYEN VAN BAN',
        customStkText: 'STK tùy chỉnh 999888777',
        paymentMethod: 'transfer',
        statementDateStr: '2026-10-01',
      },
      items: [],
      statementDate: '2026-10-01',
    };

    const res = await savePurchaseStatementDb(stmt);
    expect(res.syncedToServer).toBe(true);
    expect(dbMock.upsertPayloads[0]).toMatchObject({
      Id: 'stmt-full-1',
      BuyerAddress: '123 Lê Lợi, Q1, TP.HCM',
      BankAccNo: '999888777',
      BankName: 'Vietcombank',
      BankBranch: 'CN Tân Định',
      BankOwner: 'NGUYEN VAN BAN',
      CustomStkText: 'STK tùy chỉnh 999888777',
    });

    dbMock.rows = [dbMock.upsertPayloads[0]];
    const fetched = await fetchPurchaseStatementsDb();
    expect(fetched).toHaveLength(1);
    expect(fetched[0].sellerInfo).toMatchObject({
      buyerAddress: '123 Lê Lợi, Q1, TP.HCM',
      bankAccNo: '999888777',
      bankName: 'Vietcombank',
      bankBranch: 'CN Tân Định',
      bankOwner: 'NGUYEN VAN BAN',
      customStkText: 'STK tùy chỉnh 999888777',
    });
  });

  it('fetchRetailInvoicesDb đọc đúng ShopName từ DB và không cứng hóa SALON & SPA MINH THƯ khi trống', async () => {
    dbMock.mode = 'online';
    const inv: SavedRetailInvoice = {
      id: 'inv-shop-1',
      invoiceNo: 'HD-100',
      invoiceDate: '2026-10-02',
      headerInfo: {
        buyerName: 'Anh Minh',
        buyerAddress: 'Đà Nẵng',
        shopName: 'Cửa hàng Gạo Miền Tây',
        invoiceDateStr: '2026-10-02',
      },
      items: [],
    };
    const saveRes = await saveRetailInvoiceDb(inv);
    expect(saveRes.syncedToServer).toBe(true);
    expect(dbMock.upsertPayloads[0]).toMatchObject({ ShopName: 'Cửa hàng Gạo Miền Tây' });

    dbMock.rows = [
      { Id: 'inv-shop-1', InvoiceNo: 'HD-100', InvoiceDate: '2026-10-02', ShopName: 'Cửa hàng Gạo Miền Tây', CustomerName: 'Anh Minh', CustomerAddress: 'Đà Nẵng', Items: [] },
      { Id: 'inv-shop-2', InvoiceNo: 'HD-101', InvoiceDate: '2026-10-02', ShopName: null, CustomerName: 'Chị Lan', CustomerAddress: 'Huế', Items: [] },
    ];
    const fetched = await fetchRetailInvoicesDb();
    expect(fetched[0].headerInfo.shopName).toBe('Cửa hàng Gạo Miền Tây');
    expect(fetched[1].headerInfo.shopName).toBe('');
    expect(fetched[1].headerInfo.shopName).not.toContain('MINH THƯ');
  });

  it('DB trả thành công [] không làm sống lại cache cũ và ghi đè cache thành []', async () => {
    setActiveCacheUserId('user-1');
    store[scopedCacheKey('customer_manager_statements_db')] = JSON.stringify([{ id: 'stale-stmt' }]);
    store[scopedCacheKey('customer_manager_retail_invoices_db')] = JSON.stringify([{ id: 'stale-inv' }]);

    dbMock.mode = 'online';
    dbMock.rows = [];

    const stmts = await fetchPurchaseStatementsDb();
    const invs = await fetchRetailInvoicesDb();

    expect(stmts).toEqual([]);
    expect(invs).toEqual([]);
    expect(JSON.parse(store[scopedCacheKey('customer_manager_statements_db')])).toEqual([]);
    expect(JSON.parse(store[scopedCacheKey('customer_manager_retail_invoices_db')])).toEqual([]);

    clearAllLocalPiiCaches();
    expect(store[scopedCacheKey('customer_manager_statements_db')]).toBeUndefined();
  });

  it('xóa trả 0 dòng (RLS chặn) báo syncedToServer=false và không xóa ngầm cache local', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    store['customer_manager_statements_db'] = JSON.stringify([{ id: 'stmt-rls' }]);
    store['customer_manager_retail_invoices_db'] = JSON.stringify([{ id: 'inv-rls' }]);

    dbMock.mode = 'online';
    dbMock.deleteRows = [];

    const stmtDel = await deletePurchaseStatementDb('stmt-rls');
    const invDel = await deleteRetailInvoiceDb('inv-rls');

    expect(stmtDel.syncedToServer).toBe(false);
    expect(stmtDel.error).toBeTruthy();
    expect(invDel.syncedToServer).toBe(false);
    expect(invDel.error).toBeTruthy();
    expect(JSON.parse(store['customer_manager_statements_db'])).toHaveLength(1);
    expect(JSON.parse(store['customer_manager_retail_invoices_db'])).toHaveLength(1);
  });
});
