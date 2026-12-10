import { supabase } from '../supabase';
import { allPages } from './paging';
import { buildCustomerNameMap, type CustomerNameSource } from '../customerNames';

export async function fetchCustomerNamesByCifAPI(): Promise<Map<string, string>> {
  const rows = await allPages<CustomerNameSource>((from, to) =>
    supabase.from('Customers').select('CifKh, FullName, ArchivedAt').order('Id').range(from, to),
  );
  return buildCustomerNameMap(rows);
}
