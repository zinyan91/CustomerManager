import type { StockRow } from '../ai/inventoryProposal';
import { allPages } from './paging';
import { supabase } from '../supabase';

export function fetchAiInventoryCatalog() {
  return allPages<StockRow>((from, to) => supabase.from('InventoryItems')
    .select('Id,CategoryName,Code,Name,Unit,UnitPrice,BeginningQty,ImportQty,ExportQty,UpdatedAt')
    .order('Id').range(from, to));
}

export function fetchAiPurchaseCatalog() {
  return allPages<Record<string, unknown>>((from, to) => supabase.from('PurchaseStatements')
    .select('Id,SellerName,BuyerName,StatementDate,PaymentMethod')
    .order('StatementDate', { ascending: false }).order('Id').range(from, to));
}

export function fetchAiInvoiceCatalog() {
  return allPages<Record<string, unknown>>((from, to) => supabase.from('RetailInvoices')
    .select('Id,InvoiceNo,InvoiceDate,CustomerName,PaymentMethod')
    .order('InvoiceDate', { ascending: false }).order('Id').range(from, to));
}
