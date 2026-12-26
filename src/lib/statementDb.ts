import { allPages } from './api/paging';
import { safeLocalStorage, scopedCacheKey } from './localCacheScope';
import { supabase } from './supabase';
import type { StatementSellerInfo, StatementItem, RetailInvoiceHeader, RetailInvoiceItem } from './statement';
import { todayIso } from './utils';

const STATEMENT_STORAGE_KEY = 'customer_manager_statements_db';
const RETAIL_INVOICE_STORAGE_KEY = 'customer_manager_retail_invoices_db';

export interface StoreSyncResult {
  syncedToServer: boolean;
  error?: string;
}

export interface SavedPurchaseStatement {
  id: string;
  sellerInfo: StatementSellerInfo;
  items: StatementItem[];
  statementDate: string;
  createdAt?: string;
}

export interface SavedRetailInvoice {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  headerInfo: RetailInvoiceHeader;
  items: RetailInvoiceItem[];
  discount?: number;
  note?: string;
  paymentMethod?: string;
  createdAt?: string;
}

function getLocalStatements(): SavedPurchaseStatement[] {
  const storage = safeLocalStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(scopedCacheKey(STATEMENT_STORAGE_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalStatements(list: SavedPurchaseStatement[]): void {
  const storage = safeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(scopedCacheKey(STATEMENT_STORAGE_KEY), JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function getLocalRetailInvoices(): SavedRetailInvoice[] {
  const storage = safeLocalStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(scopedCacheKey(RETAIL_INVOICE_STORAGE_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalRetailInvoices(list: SavedRetailInvoice[]): void {
  const storage = safeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(scopedCacheKey(RETAIL_INVOICE_STORAGE_KEY), JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchPurchaseStatementsDb(): Promise<SavedPurchaseStatement[]> {
  try {
    const data = await allPages<Record<string, any>>((from, to) =>
      supabase
        .from('PurchaseStatements')
        .select('*')
        .order('CreatedAt', { ascending: false })
        .order('Id', { ascending: true })
        .range(from, to),
    );

    const statements: SavedPurchaseStatement[] = data.map((d) => ({
      id: d.Id,
      sellerInfo: {
        sellerName: d.SellerName || '',
        sellerAddress: d.SellerAddress || '',
        sellerIdCard: d.SellerIdCard || '',
        sellerBankAcc: d.SellerBankAcc || '',
        paymentMethod: (d.PaymentMethod as 'transfer' | 'cash') || 'transfer',
        buyerName: d.BuyerName || '',
        buyerIdCard: d.BuyerIdCard || '',
        buyerAddress: d.BuyerAddress || '',
        bankAccNo: d.BankAccNo || '',
        bankName: d.BankName || '',
        bankBranch: d.BankBranch || '',
        bankOwner: d.BankOwner || '',
        customStkText: d.CustomStkText || '',
        statementDateStr: d.StatementDate || todayIso(),
      },
      items: Array.isArray(d.Items) ? d.Items : [],
      statementDate: d.StatementDate || todayIso(),
      createdAt: d.CreatedAt,
    }));

    saveLocalStatements(statements);
    return statements;
  } catch (err) {
    console.error('fetchPurchaseStatementsDb error (using local fallback):', err);
    return getLocalStatements();
  }
}

export async function savePurchaseStatementDb(stmt: SavedPurchaseStatement): Promise<StoreSyncResult> {
  let syncedToServer = true;
  let errorMessage: string | undefined;

  try {
    const payload = {
      Id: stmt.id,
      SellerName: stmt.sellerInfo.sellerName,
      SellerAddress: stmt.sellerInfo.sellerAddress || '',
      SellerIdCard: stmt.sellerInfo.sellerIdCard || '',
      SellerBankAcc: stmt.sellerInfo.sellerBankAcc || '',
      PaymentMethod: stmt.sellerInfo.paymentMethod || 'transfer',
      BuyerName: stmt.sellerInfo.buyerName || '',
      BuyerIdCard: stmt.sellerInfo.buyerIdCard || '',
      BuyerAddress: stmt.sellerInfo.buyerAddress || '',
      BankAccNo: stmt.sellerInfo.bankAccNo || '',
      BankName: stmt.sellerInfo.bankName || '',
      BankBranch: stmt.sellerInfo.bankBranch || '',
      BankOwner: stmt.sellerInfo.bankOwner || '',
      CustomStkText: stmt.sellerInfo.customStkText || '',
      StatementDate: stmt.statementDate || stmt.sellerInfo.statementDateStr || todayIso(),
      Items: stmt.items,
      UpdatedAt: new Date().toISOString(),
    };

    const { error } = await supabase.from('PurchaseStatements').upsert(payload);
    if (error) {
      syncedToServer = false;
      errorMessage = error.message;
      console.error('savePurchaseStatementDb error:', error);
    }
  } catch (err) {
    syncedToServer = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    console.error('savePurchaseStatementDb error:', err);
  }

  const current = getLocalStatements();
  const idx = current.findIndex(s => s.id === stmt.id);
  const updated = idx >= 0
    ? current.map((s, i) => (i === idx ? stmt : s))
    : [stmt, ...current];
  saveLocalStatements(updated);

  return errorMessage ? { syncedToServer, error: errorMessage } : { syncedToServer };
}

export async function deletePurchaseStatementDb(id: string): Promise<StoreSyncResult> {
  let syncedToServer = true;
  let errorMessage: string | undefined;
  let removeLocal = true;

  try {
    const { data, error } = await supabase
      .from('PurchaseStatements')
      .delete()
      .eq('Id', id)
      .select('Id');

    if (error) {
      syncedToServer = false;
      errorMessage = error.message;
      console.error('deletePurchaseStatementDb error:', error);
    } else if (!data || data.length === 0) {
      syncedToServer = false;
      removeLocal = false;
      errorMessage = 'Không xóa được bảng kê trên máy chủ (không có quyền hoặc bản ghi không tồn tại).';
      console.error('deletePurchaseStatementDb:', errorMessage);
    }
  } catch (err) {
    syncedToServer = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    console.error('deletePurchaseStatementDb error:', err);
  }

  if (removeLocal) {
    const current = getLocalStatements();
    saveLocalStatements(current.filter(s => s.id !== id));
  }

  return errorMessage ? { syncedToServer, error: errorMessage } : { syncedToServer };
}

export async function fetchRetailInvoicesDb(): Promise<SavedRetailInvoice[]> {
  try {
    const data = await allPages<Record<string, any>>((from, to) =>
      supabase
        .from('RetailInvoices')
        .select('*')
        .order('CreatedAt', { ascending: false })
        .order('Id', { ascending: true })
        .range(from, to),
    );

    const invoices: SavedRetailInvoice[] = data.map((d) => ({
      id: d.Id,
      invoiceNo: d.InvoiceNo || d.Id,
      invoiceDate: d.InvoiceDate || todayIso(),
      headerInfo: {
        buyerName: d.CustomerName || '',
        buyerAddress: d.CustomerAddress || '',
        shopName: d.ShopName || '',
        invoiceDateStr: d.InvoiceDate || todayIso(),
      },
      items: Array.isArray(d.Items) ? d.Items : [],
      discount: Number(d.Discount || 0),
      note: d.Note || '',
      paymentMethod: d.PaymentMethod || 'cash',
      createdAt: d.CreatedAt,
    }));

    saveLocalRetailInvoices(invoices);
    return invoices;
  } catch (err) {
    console.error('fetchRetailInvoicesDb error (using local fallback):', err);
    return getLocalRetailInvoices();
  }
}

export async function saveRetailInvoiceDb(inv: SavedRetailInvoice): Promise<StoreSyncResult> {
  let syncedToServer = true;
  let errorMessage: string | undefined;

  try {
    const payload = {
      Id: inv.id,
      InvoiceNo: inv.invoiceNo,
      InvoiceDate: inv.invoiceDate || todayIso(),
      ShopName: inv.headerInfo.shopName || '',
      CustomerName: inv.headerInfo.buyerName || '',
      CustomerAddress: inv.headerInfo.buyerAddress || '',
      PaymentMethod: inv.paymentMethod || 'cash',
      Items: inv.items,
      Discount: inv.discount || 0,
      Note: inv.note || '',
      UpdatedAt: new Date().toISOString(),
    };

    const { error } = await supabase.from('RetailInvoices').upsert(payload);
    if (error) {
      syncedToServer = false;
      errorMessage = error.message;
      console.error('saveRetailInvoiceDb error:', error);
    }
  } catch (err) {
    syncedToServer = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    console.error('saveRetailInvoiceDb error:', err);
  }

  const current = getLocalRetailInvoices();
  const idx = current.findIndex(i => i.id === inv.id);
  const updated = idx >= 0
    ? current.map((i, k) => (k === idx ? inv : i))
    : [inv, ...current];
  saveLocalRetailInvoices(updated);

  return errorMessage ? { syncedToServer, error: errorMessage } : { syncedToServer };
}

export async function deleteRetailInvoiceDb(id: string): Promise<StoreSyncResult> {
  let syncedToServer = true;
  let errorMessage: string | undefined;
  let removeLocal = true;

  try {
    const { data, error } = await supabase
      .from('RetailInvoices')
      .delete()
      .eq('Id', id)
      .select('Id');

    if (error) {
      syncedToServer = false;
      errorMessage = error.message;
      console.error('deleteRetailInvoiceDb error:', error);
    } else if (!data || data.length === 0) {
      syncedToServer = false;
      removeLocal = false;
      errorMessage = 'Không xóa được hóa đơn trên máy chủ (không có quyền hoặc bản ghi không tồn tại).';
      console.error('deleteRetailInvoiceDb:', errorMessage);
    }
  } catch (err) {
    syncedToServer = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    console.error('deleteRetailInvoiceDb error:', err);
  }

  if (removeLocal) {
    const current = getLocalRetailInvoices();
    saveLocalRetailInvoices(current.filter(i => i.id !== id));
  }

  return errorMessage ? { syncedToServer, error: errorMessage } : { syncedToServer };
}
